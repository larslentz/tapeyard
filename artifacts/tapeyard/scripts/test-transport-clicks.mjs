import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { defaults, moduleDefinitions } from '../src/audio/settings.ts';

const source = readFileSync(new URL('../src/audio/tape-worklet.js', import.meta.url), 'utf8');

function render({ click = 1, age = 100, sampleRate = 44100, duration = 1, start = 0, offset = 0, seconds = duration + start - offset, update } = {}) {
  let Processor;
  vm.runInNewContext(source, {
    AudioWorkletProcessor: class {
      constructor() { this.port = {}; }
    },
    sampleRate,
    registerProcessor(name, value) {
      assert.equal(name, 'tapeyard-dsp');
      Processor = value;
    },
  });
  const settings = defaults();
  settings.age = age;
  settings.modules.mechanism.params = { hum: 0, rumble: 0, click };
  const processor = new Processor({
    processorOptions: { id: 'mechanism', settings, duration, start, offset },
  });
  const length = Math.ceil(seconds * sampleRate);
  const channels = [new Float32Array(length), new Float32Array(length)];
  let updated = false;
  for (let frame = 0; frame < length; frame += 128) {
    if (update && !updated && frame / sampleRate >= update.at) {
      const next = structuredClone(settings);
      next.modules.mechanism.params.click = update.click;
      processor.port.onmessage({ data: { settings: next } });
      updated = true;
    }
    const block = [new Float32Array(128), new Float32Array(128)];
    processor.process([[new Float32Array(128), new Float32Array(128)]], [block]);
    block.forEach((samples, ch) => channels[ch].set(samples.subarray(0, Math.min(128, length - frame)), frame));
  }
  return channels;
}

function energy(samples, from = 0, to = samples.length) {
  let sum = 0;
  for (let i = from; i < to; i++) {
    assert.ok(Number.isFinite(samples[i]), 'audio samples must remain finite');
    sum += samples[i] ** 2;
  }
  return sum;
}

test('Transport clicks is a continuous slider, preserving the existing 0–1 preset range', () => {
  const control = moduleDefinitions.find((m) => m.id === 'mechanism').controls.find((c) => c.key === 'click');
  assert.equal(control.min, 0);
  assert.equal(control.max, 1);
  assert.ok(control.step < 1);
});

for (const sampleRate of [44100, 48000]) {
  test(`click level changes actual start and end audio at ${sampleRate} Hz`, () => {
    const off = render({ click: 0, sampleRate });
    const quiet = render({ click: 0.25, sampleRate });
    const medium = render({ click: 0.5, sampleRate });
    const loud = render({ click: 1, sampleRate });
    for (let ch = 0; ch < 2; ch++) {
      assert.equal(energy(off[ch]), 0);
      const fullEnergy = energy(loud[ch]);
      assert.ok(fullEnergy > 0);
      assert.ok(Math.abs(energy(quiet[ch]) / fullEnergy - 0.0625) < 0.00001);
      assert.ok(Math.abs(energy(medium[ch]) / fullEnergy - 0.25) < 0.00001);
      assert.ok(energy(loud[ch], 0, Math.floor(sampleRate * 0.04)) > 0, 'start click exists');
      assert.equal(energy(loud[ch], Math.ceil(sampleRate * 0.04), Math.floor(sampleRate * 0.95)), 0, 'no mid-track clicking');
      assert.ok(energy(loud[ch], Math.ceil(sampleRate * 0.96), Math.floor(sampleRate * 0.98)) > 0, 'end click begins before transport cleanup');
      assert.ok(energy(loud[ch], 0, Math.floor(sampleRate * 0.04)) > 0.01, 'full-level click has useful energy');
    }
  });
}

test('a live level update reaches the end click without inserting a mid-track click', () => {
  const [samples] = render({ click: 0, update: { at: 0.5, click: 1 } });
  assert.equal(energy(samples, 0, Math.floor(44100 * 0.95)), 0);
  assert.ok(energy(samples, Math.ceil(44100 * 0.96), Math.floor(44100 * 0.98)) > 0);
});

test('preview pre-roll and seeking do not produce clicks before the track starts or in its middle', () => {
  const [preview] = render({ start: 0.025 });
  assert.equal(energy(preview, 0, Math.floor(44100 * 0.025)), 0);
  assert.ok(energy(preview, Math.ceil(44100 * 0.025), Math.floor(44100 * 0.06)) > 0);
  const [seek] = render({ offset: 0.5 });
  assert.equal(energy(seek, 0, Math.floor(44100 * 0.45)), 0);
  assert.ok(energy(seek, Math.ceil(44100 * 0.46), Math.floor(44100 * 0.48)) > 0);
});

test('Age zero stays clean and seeded click output remains reproducible', () => {
  assert.equal(energy(render({ age: 0 })[0]), 0);
  const first = render();
  const second = render();
  first.forEach((channel, ch) => assert.deepEqual(channel, second[ch]));
});
