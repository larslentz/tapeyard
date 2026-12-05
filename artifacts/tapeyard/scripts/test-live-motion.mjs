import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { defaults } from '../src/audio/settings.ts';

const source = readFileSync(new URL('../src/audio/tape-worklet.js', import.meta.url), 'utf8');

function render({ sampleRate = 44100, seconds = 2, age = 58, deck = 'boombox', params = {}, change = {}, tone = 1000 } = {}) {
  let Processor;
  vm.runInNewContext(source, {
    sampleRate,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor(name, value) { Processor = value; },
  });
  const settings = defaults();
  settings.age = age;
  settings.deck = deck;
  Object.assign(settings.modules.motion.params, params);
  const processor = new Processor({ processorOptions: { id: 'motion', settings } });
  const length = Math.round(sampleRate * seconds);
  const channels = [new Float32Array(length), new Float32Array(length)];
  const updateFrame = Math.ceil(sampleRate / 128) * 128;
  let minDelay = Infinity;
  let maxDelay = 0;
  const readDelay = processor.delay.bind(processor);
  processor.delay = (ch, delay) => {
    minDelay = Math.min(minDelay, delay);
    maxDelay = Math.max(maxDelay, delay);
    return readDelay(ch, delay);
  };
  for (let frame = 0; frame < length; frame += 128) {
    if (frame === updateFrame) {
      const next = structuredClone(settings);
      Object.assign(next.modules.motion.params, change);
      processor.port.onmessage({ data: { settings: next } });
    }
    const input = new Float32Array(128);
    for (let i = 0; i < 128; i++) input[i] = 0.3 * Math.sin(2 * Math.PI * tone * (frame + i) / sampleRate);
    const output = [new Float32Array(128), new Float32Array(128)];
    processor.process([[input, input]], [output]);
    output.forEach((samples, ch) => channels[ch].set(samples.subarray(0, Math.min(128, length - frame)), frame));
  }
  for (const samples of channels) for (const value of samples) {
    assert.ok(Number.isFinite(value));
    assert.ok(Math.abs(value) <= 0.30001, 'interpolated output must stay within the input peak');
  }
  return { channels, updateFrame, minDelay, maxDelay };
}

function rmsDifference(a, b, from) {
  let sum = 0;
  for (let i = from; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum / (a.length - from));
}

for (const sampleRate of [44100, 48000]) {
  test(`live depth, wow and flutter updates change audio at the reported settings (${sampleRate} Hz)`, () => {
    const base = render({ sampleRate });
    for (const [parameter, value, minimum] of [['amount', 100, 0.01], ['wow', 3, 0.01], ['flutter', 40, 0.008]]) {
      const changed = render({ sampleRate, change: { [parameter]: value } });
      const difference = rmsDifference(base.channels[0], changed.channels[0], Math.round(sampleRate * 1.2));
      assert.ok(difference > minimum, `${parameter} live update was too weak: ${difference}`);
      assert.deepEqual(changed.channels[0], changed.channels[1], 'both channels share modulation timing');
      assert.equal(rmsDifference(base.channels[0].subarray(0, base.updateFrame), changed.channels[0].subarray(0, changed.updateFrame), 0), 0, 'audio stays identical before the live update');
    }
  });
}

test('changing the wow rate does not cause a discontinuous phase jump', () => {
  const changed = render({ tone: 440, change: { wow: 3 } });
  const samples = changed.channels[0], at = changed.updateFrame;
  assert.ok(Math.abs(samples[at] - samples[at - 1]) < 0.04, 'rate changes must not abruptly jump the output waveform');
});

test('the slowest wow at maximum wear/depth has enough delay headroom', () => {
  const result = render({ seconds: 11, age: 100, deck: 'portable', params: { amount: 100, wow: 0.1, flutter: 6, drift: 0, scrape: 0 } });
  assert.ok(result.minDelay > 0.0015, `delay should not hit the old 1 ms clamp: ${result.minDelay}`);
  assert.ok(result.maxDelay < 0.2);
});

test('Age zero remains clean, and seeded playback remains reproducible', () => {
  const { channels } = render({ age: 0, change: { amount: 100, wow: 5.9, flutter: 60 } });
  for (let i = 0; i < channels[0].length; i++) {
    const expected = Math.fround(0.3 * Math.sin(2 * Math.PI * 1000 * i / 44100));
    assert.equal(channels[0][i], expected);
  }
  assert.deepEqual(render().channels, render().channels);
});
