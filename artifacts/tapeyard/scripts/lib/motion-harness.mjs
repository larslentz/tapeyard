import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { defaults } from '../../src/audio/settings.ts';

const source = readFileSync(new URL('../../src/audio/tape-worklet.js', import.meta.url), 'utf8');
const script = new vm.Script(source);
export function loadDSP(sampleRate = 44100) {
  let Processor;
  const context = vm.createContext({
    sampleRate, currentTime: 0,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor(name, value) { Processor = value; },
  });
  script.runInContext(context);
  return { ...vm.runInContext('({ MotionDSP, motionTargets })', context), Processor, context };
}
export const tone = (t) => .25 * Math.sin(2 * Math.PI * 997 * t);

export function renderMotion({ sampleRate = 44100, seconds = 3, settings = defaults(), targets,
  signal = tone, preRoll = 0, contextStart = 0, update, rightGain = 1 } = {}) {
  const { Processor, MotionDSP, context } = loadDSP(sampleRate);
  const frames = Math.round(seconds * sampleRate) + preRoll;
  const output = [new Float32Array(frames), new Float32Array(frames)];
  const delays = new Float64Array(frames);
  const processor = targets
    ? null
    : new Processor({ processorOptions: { id: 'motion', settings, motionStart: contextStart + preRoll / sampleRate, motionOffset: 0 } });
  const core = targets ? new MotionDSP(sampleRate, 2 ** 18, targets, settings.seed) : null;
  const rings = core ? [new Float32Array(2 ** 18), new Float32Array(2 ** 18)] : null;
  let recorded = 0;
  if (processor) {
    const delay = processor.delay.bind(processor);
    processor.delay = (ch, seconds) => {
      if (ch === 0 && recorded < delays.length) delays[recorded++] = seconds;
      return delay(ch, seconds);
    };
  }
  for (let frame = 0; frame < frames; frame += 128) {
    context.currentTime = contextStart + frame / sampleRate;
    if (update && frame >= update.frame && !update.done) {
      if (core) core.set(update.targets);
      else processor.port.onmessage({ data: { settings: update.settings } });
      update.done = true;
    }
    const input = [new Float32Array(128), new Float32Array(128)];
    for (let i = 0; i < 128; i++) {
      const t = (frame + i - preRoll) / sampleRate;
      input[0][i] = t < 0 ? 0 : signal(t);
      input[1][i] = input[0][i] * rightGain;
    }
    if (core) {
      for (let i = 0; i < 128 && frame + i < frames; i++) {
        const f = frame + i, pos = f & (2 ** 18 - 1), delay = core.next();
        delays[f] = delay;
        for (let ch = 0; ch < 2; ch++) {
          rings[ch][pos] = input[ch][i];
          const read = pos - delay * sampleRate, index = Math.floor(read), fraction = read - index;
          output[ch][f] = rings[ch][index & (2 ** 18 - 1)] * (1 - fraction)
            + rings[ch][(index + 1) & (2 ** 18 - 1)] * fraction;
        }
      }
    } else {
      const block = [new Float32Array(128), new Float32Array(128)];
      processor.process([input], [block]);
      block.forEach((samples, ch) => output[ch].set(samples.subarray(0, Math.min(128, frames - frame)), frame));
    }
  }
  return { output, delays, core: core ?? processor.calibratedMotion, processor };
}
export function speedPeaks(delays, rate, fromSeconds = 1) {
  let min = Infinity, max = -Infinity;
  for (let i = Math.max(1, Math.round(fromSeconds * rate)); i < delays.length; i++) {
    const speed = 1 - (delays[i] - delays[i - 1]) * rate;
    min = Math.min(min, speed); max = Math.max(max, speed);
  }
  return { min, max };
}
export function measuredTonePeaks(samples, rate, fromSeconds = 1) {
  let last, min = Infinity, max = -Infinity;
  for (let i = Math.max(1, Math.round(fromSeconds * rate)); i < samples.length; i++) {
    if (samples[i - 1] <= 0 && samples[i] > 0) {
      const at = i - 1 - samples[i - 1] / (samples[i] - samples[i - 1]);
      if (last !== undefined) {
        const frequency = rate / (at - last);
        min = Math.min(min, frequency); max = Math.max(max, frequency);
      }
      last = at;
    }
  }
  return { min, max };
}
export function rmsDifference(a, b) {
  let energy = 0;
  for (let i = 0; i < a.length; i++) energy += (a[i] - b[i]) ** 2;
  return Math.sqrt(energy / a.length);
}
export function assertFinite(assert, render) {
  for (const samples of render.output) for (const sample of samples)
    assert.ok(Number.isFinite(sample) && Math.abs(sample) <= .60001, 'invalid or excessive sample');
  for (const delay of render.delays)
    assert.ok(Number.isFinite(delay) && delay >= 0 && delay < 2, 'unsafe read-head delay');
}
