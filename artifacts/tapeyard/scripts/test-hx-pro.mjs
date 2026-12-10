import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { defaults, sanitizeSettings } from '../src/audio/settings.ts';

const source = readFileSync(new URL('../src/audio/tape-worklet.js', import.meta.url), 'utf8');

function runModule(id, settings, signal, { sampleRate = 44100, seconds = 0.5 } = {}) {
  let Processor;
  vm.runInNewContext(source, {
    sampleRate,
    currentTime: 0,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor(_name, value) { Processor = value; },
  });
  const processor = new Processor({ processorOptions: { id, settings, duration: seconds, start: 0, offset: 0 } });
  const frames = Math.round(sampleRate * seconds);
  const out = [new Float32Array(frames), new Float32Array(frames)];
  for (let f = 0; f < frames; f += 128) {
    const inp = [new Float32Array(128), new Float32Array(128)];
    for (let i = 0; i < 128; i++) {
      const v = signal((f + i) / sampleRate);
      inp[0][i] = v;
      inp[1][i] = v;
    }
    const block = [new Float32Array(128), new Float32Array(128)];
    processor.process([inp], [block]);
    for (let ch = 0; ch < 2; ch++) out[ch].set(block[ch].subarray(0, Math.min(128, frames - f)), f);
  }
  for (const ch of out) for (const v of ch) assert.ok(Number.isFinite(v), 'sample must remain finite');
  return out[0];
}

function rms(samples, from = Math.floor(samples.length * 0.25)) {
  let sum = 0;
  for (let i = from; i < samples.length; i++) sum += samples[i] ** 2;
  return Math.sqrt(sum / (samples.length - from));
}

function make(noiseReduction, hxPro) {
  const s = defaults();
  s.age = 85;
  s.tape = 'I';
  s.noiseReduction = noiseReduction;
  s.hxPro = hxPro;
  s.modules.saturation.params.record = 15;
  s.modules.saturation.params.compression = 60;
  return sanitizeSettings(s);
}

test('HX Pro alone does not cut tape hiss or apply playback companding (unlike B-type)', () => {
  const hissOff = runModule('noise', make('off', false), () => 0);
  const hissHx = runModule('noise', make('off', true), () => 0);
  const hissB = runModule('noise', make('B', false), () => 0);
  assert.deepEqual(hissHx, hissOff, 'HX Pro alone must leave tape hiss identical to Off');
  assert.ok(rms(hissB) < rms(hissOff) * 0.6, 'B-type should reduce tape hiss');

  const quietTreble = (t) => 0.01 * Math.sin(2 * Math.PI * 8000 * t);
  const nrOff = runModule('nr', make('off', false), quietTreble);
  const nrHx = runModule('nr', make('off', true), quietTreble);
  const nrB = runModule('nr', make('B', false), quietTreble);
  assert.deepEqual(nrHx, nrOff, 'HX Pro requires no playback decoding/companding');
  assert.ok(rms(nrB) < rms(nrOff) * 0.9, 'B-type should attenuate quiet treble');
});

test('HX Pro dynamically preserves treble headroom on loud highs while staying transparent on bass-only input', () => {
  const loudTreble = (t) => 0.45 * Math.sin(2 * Math.PI * 8000 * t);
  const satOff = runModule('saturation', make('off', false), loudTreble);
  const satHx = runModule('saturation', make('off', true), loudTreble);
  assert.ok(rms(satHx) > rms(satOff) * 1.15, `HX Pro should preserve more loud treble headroom: off=${rms(satOff).toFixed(4)} hx=${rms(satHx).toFixed(4)}`);

  const lowOnly = (t) => 0.45 * Math.sin(2 * Math.PI * 180 * t);
  const lowOff = runModule('saturation', make('off', false), lowOnly);
  const lowHx = runModule('saturation', make('off', true), lowOnly);
  const lowDiffRatio = Math.abs(rms(lowHx) - rms(lowOff)) / rms(lowOff);
  assert.ok(lowDiffRatio < 0.03, `HX Pro should stay nearly transparent on low-only signals: diff=${lowDiffRatio.toFixed(4)}`);

  const respOff = runModule('response', make('off', false), loudTreble);
  const respHx = runModule('response', make('off', true), loudTreble);
  assert.ok(rms(respHx) > rms(respOff) * 1.05, 'HX Pro should extend tape high-frequency response on Type I');
});

test('B-type and HX Pro can be enabled simultaneously, applying both hiss reduction and treble headroom', () => {
  const both = make('B', true);
  assert.equal(both.noiseReduction, 'B');
  assert.equal(both.hxPro, true);

  const hissOff = runModule('noise', make('off', false), () => 0);
  const hissBoth = runModule('noise', both, () => 0);
  const hissB = runModule('noise', make('B', false), () => 0);
  assert.deepEqual(hissBoth, hissB, 'B-type + HX Pro applies B-type hiss reduction');
  assert.ok(rms(hissBoth) < rms(hissOff) * 0.6);

  const loudTreble = (t) => 0.45 * Math.sin(2 * Math.PI * 8000 * t);
  const satBoth = runModule('saturation', both, loudTreble);
  const satHx = runModule('saturation', make('off', true), loudTreble);
  const satB = runModule('saturation', make('B', false), loudTreble);
  assert.deepEqual(satBoth, satHx, 'B-type + HX Pro applies HX Pro dynamic-bias headroom');
  assert.ok(rms(satBoth) > rms(satB) * 1.15);
});

test('B-type + HX Pro stays completely clean at Age zero', () => {
  const s = make('B', true);
  s.age = 0;
  const sig = (t) => 0.3 * Math.sin(2 * Math.PI * 8000 * t);
  const out = runModule('saturation', s, sig, { seconds: 0.1 });
  for (let i = 0; i < out.length; i++) {
    assert.equal(out[i], Math.fround(sig(i / 44100)));
  }
});
