import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { defaults, sanitizeSettings } from '../src/audio/settings.ts';

const source = readFileSync(new URL('../src/audio/tape-worklet.js', import.meta.url), 'utf8');

function runTransport(settings, signal, { sampleRate = 44100, seconds = 4 } = {}) {
  let Processor;
  vm.runInNewContext(source, {
    sampleRate,
    currentTime: 0,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor(_name, value) { Processor = value; },
  });
  const processor = new Processor({ processorOptions: { id: 'transport', settings, duration: seconds, start: 0, offset: 0 } });
  const frames = Math.round(sampleRate * seconds);
  const out = new Float32Array(frames);
  for (let f = 0; f < frames; f += 128) {
    const inp = [new Float32Array(128), new Float32Array(128)];
    for (let i = 0; i < 128; i++) {
      const v = signal((f + i) / sampleRate);
      inp[0][i] = v;
      inp[1][i] = v;
    }
    const block = [new Float32Array(128), new Float32Array(128)];
    processor.process([inp], [block]);
    out.set(block[0].subarray(0, Math.min(128, frames - f)), f);
  }
  return out;
}

function zeroCrossingHz(samples, startSec, endSec, sampleRate = 44100) {
  const from = Math.floor(startSec * sampleRate);
  const to = Math.floor(endSec * sampleRate);
  let crossings = 0;
  for (let i = from + 1; i < to; i++) {
    if (samples[i - 1] <= 0 && samples[i] > 0) crossings++;
  }
  return crossings / (endSec - startSec);
}

test('Start slide pitches up smoothly from slow to normal speed without discontinuity', () => {
  const s = defaults();
  s.modules.transport.params.start = 1;
  const out = runTransport(sanitizeSettings(s), (t) => 0.4 * Math.sin(2 * Math.PI * 440 * t), { seconds: 1.5 });
  const earlyHz = zeroCrossingHz(out, 0.05, 0.25);
  const lateHz = zeroCrossingHz(out, 0.7, 1.2);
  assert.ok(earlyHz < 340, `expected slow start pitch, got ${earlyHz.toFixed(1)} Hz`);
  assert.ok(Math.abs(lateHz - 440) < 5, `expected normal 440 Hz after start slide, got ${lateHz.toFixed(1)} Hz`);
});

test('Stop slide pitches down and fades out at the end of the track', () => {
  const s = defaults();
  s.modules.transport.params.stop = 1;
  const out = runTransport(sanitizeSettings(s), (t) => 0.4 * Math.sin(2 * Math.PI * 440 * t), { seconds: 2.0 });
  const midHz = zeroCrossingHz(out, 0.4, 0.9);
  const endHz = zeroCrossingHz(out, 1.45, 1.85);
  assert.ok(Math.abs(midHz - 440) < 5, `expected 440 Hz before stop slide, got ${midHz.toFixed(1)} Hz`);
  assert.ok(endHz < 380, `expected falling pitch during stop slide, got ${endHz.toFixed(1)} Hz`);
  assert.ok(Math.abs(out[out.length - 1]) < 0.01, 'expected fade out at end of stop slide');
});

test('Side flip inserts a silent midpoint gap with edge clicks', () => {
  const s = defaults();
  s.modules.transport.params.flip = 1;
  s.modules.transport.params.gap = 1;
  const out = runTransport(sanitizeSettings(s), (t) => 0.4 * Math.sin(2 * Math.PI * 440 * t), { seconds: 4.0 });
  // Midpoint gap is [1.5, 2.5]; center [1.7, 2.3] must be silent.
  let centerEnergy = 0;
  for (let i = Math.floor(1.7 * 44100); i < Math.floor(2.3 * 44100); i++) centerEnergy += Math.abs(out[i]);
  assert.equal(centerEnergy, 0, 'side flip gap center must be silent');
  // Edge around 1.5s should have click energy
  let edgePeak = 0;
  for (let i = Math.floor(1.5 * 44100); i < Math.floor(1.508 * 44100); i++) edgePeak = Math.max(edgePeak, Math.abs(out[i]));
  assert.ok(edgePeak > 0.01, `expected side flip click at gap edge, got ${edgePeak}`);
});
