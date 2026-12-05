import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaults, sanitizeSettings, factoryPresets } from '../src/audio/settings.ts';
import { motionDepths } from '../src/audio/motion.ts';
import { loadDSP, renderMotion, speedPeaks, measuredTonePeaks, rmsDifference, assertFinite } from './lib/motion-harness.mjs';

const isolated = (wowPercent, wowRate = 1, flutterPercent = 0, flutterRate = 10) =>
  ({ wowPercent, wowRate, flutterPercent, flutterRate, drift: 0, scrape: 0 });
const near = (actual, expected, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected} by more than ${tolerance}`);

for (const sampleRate of [44100, 48000]) for (const depth of [.1, 1, 3]) {
  test(`${depth}% single-sine wow is calibrated in read speed AND rendered tone at ${sampleRate} Hz`, () => {
    const result = renderMotion({ sampleRate, targets: isolated(depth) });
    const speed = speedPeaks(result.delays, sampleRate);
    const frequency = measuredTonePeaks(result.output[0], sampleRate);
    near(speed.min, 1 - depth / 100, 1e-7);
    near(speed.max, 1 + depth / 100, 1e-7);
    near(frequency.min, 997 * (1 - depth / 100), 997 * depth / 100 * .025);
    near(frequency.max, 997 * (1 + depth / 100), 997 * depth / 100 * .025);
    assert.equal(result.core.guardFrames, 0);
    assertFinite(assert, result);
    console.log(JSON.stringify({ sampleRate, depthPercent: depth, readSpeed: speed, measuredHz: frequency }));
  });
}

test('delay excursion matches the 1% / 1 Hz and 1% / 10 Hz examples', () => {
  for (const rate of [1, 10]) {
    const result = renderMotion({ targets: rate === 1 ? isolated(1) : isolated(0, 1, 1, rate) });
    let min = Infinity, max = -Infinity;
    for (let i = 44100; i < result.delays.length; i++) {
      min = Math.min(min, result.delays[i]); max = Math.max(max, result.delays[i]);
    }
    const measured = (max - min) / 2, expected = .01 / (2 * Math.PI * rate);
    near(measured, expected, expected * .00001);
    console.log(`${rate} Hz at 1%: measured excursion ${(measured * 1000).toFixed(6)} ms`);
  }
});

test('fixed depth remains calibrated across wow and flutter rates, including 60 Hz flutter', () => {
  for (const [component, rate] of [['wow', .1], ['wow', 3], ['wow', 5.9], ['flutter', 6], ['flutter', 10], ['flutter', 60]]) {
    const targets = component === 'wow' ? isolated(1, rate) : isolated(0, 1, 1, rate);
    const result = renderMotion({ targets, seconds: rate < 1 ? 12 : 2 });
    const speed = speedPeaks(result.delays, 44100, .5);
    near(speed.min, .99, 1e-6); near(speed.max, 1.01, 1e-6);
    assert.equal(result.core.guardFrames, 0);
  }
});

test('zero amount and zero or near-zero rates are safe and unmodulated', () => {
  for (const targets of [isolated(0), isolated(3, 0, 1, 0), isolated(3, 1e-8, 1, 1e-8), isolated(3, .0001, 1, .0001), isolated(3, .01, 1, .01)]) {
    const result = renderMotion({ targets });
    const speed = speedPeaks(result.delays, 44100);
    near(speed.min, 1); near(speed.max, 1); assertFinite(assert, result);
  }
  const settings = defaults(); settings.modules.motion.params.amount = 0;
  const result = renderMotion({ settings });
  const speed = speedPeaks(result.delays, 44100);
  near(speed.min, 1); near(speed.max, 1);
});

test('changing the seed updates bounded drift without moving the read head abruptly', () => {
  const { MotionDSP } = loadDSP(), targets = { ...isolated(3), drift: 1 };
  const a = new MotionDSP(44100, 2 ** 18, targets, 1985);
  const b = new MotionDSP(44100, 2 ** 18, targets, 1985);
  for (let i = 0; i < 1024; i++) { a.next(); b.next(); }
  const delay = a.delay;
  a.setSeed(42);
  assert.equal(a.delay, delay, 'seed edits cannot jump the read head');
  a.next(); b.next();
  assert.notEqual(a.speed, b.speed);
  assert.ok(Math.abs(a.speed - 1) <= .033);
});

test('UI/worklet mappings agree for all decks, Age endpoints and low Amount settings', () => {
  const { motionTargets } = loadDSP();
  for (const deck of ['reference', 'mid', 'boombox', 'portable']) for (const age of [0, 14, 58, 100])
    for (const amount of [0, .1, 5, 12.9099444874, 18.2574185835, 28.8675134595, 50, 100]) {
      const s = defaults(); s.deck = deck; s.age = age; s.modules.motion.params.amount = amount;
      const ui = motionDepths(s), dsp = motionTargets(s.modules.motion.params, age, deck);
      near(ui.wowPercent, dsp.wowPercent); near(ui.flutterPercent, dsp.flutterPercent);
      assert.ok(ui.wowPercent <= 3 && ui.flutterPercent <= 1);
    }
  const s = defaults(); s.deck = 'portable'; s.age = 100;
  for (const percent of [.05, .1, .25]) {
    s.modules.motion.params.amount = 100 * Math.sqrt(percent / 3);
    near(motionDepths(s).wowPercent, percent);
    near(sanitizeSettings(s).modules.motion.params.amount, s.modules.motion.params.amount);
  }
});

test('summed motion has a documented 4.4% bound, coherent stereo and no read-head guard activation', () => {
  const s = defaults(); s.age = 100; s.deck = 'portable';
  Object.assign(s.modules.motion.params, { amount: 100, wow: .1, flutter: 6, drift: 100, scrape: 100 });
  const result = renderMotion({ settings: s, seconds: 22, rightGain: .5 });
  const speed = speedPeaks(result.delays, 44100);
  assert.ok(speed.min >= .956 - 1e-8 && speed.max <= 1.044 + 1e-8);
  assert.equal(result.core.guardFrames, 0, 'no modulation waveform clipping at the supported extremes');
  for (let i = 0; i < result.output[0].length; i++) near(result.output[1][i], result.output[0][i] * .5, 1e-7);
  assertFinite(assert, result);
});

test('real-time preroll and offline start use equivalent source-relative motion and seeded output', () => {
  const s = defaults(); s.age = 100; s.modules.motion.params.amount = 90;
  const offline = renderMotion({ settings: s });
  const preview = renderMotion({ settings: s, preRoll: 256, contextStart: 12 });
  const difference = rmsDifference(offline.output[0], preview.output[0].subarray(256));
  assert.ok(difference < 1e-6, `preview/offline mismatch: ${difference}`);
  assert.deepEqual(renderMotion({ settings: s }).output, offline.output);
});

test('live macro/rate changes stay bounded and continuous on sine, piano-like and pad signals', () => {
  const signals = [
    (t) => .25 * Math.sin(2 * Math.PI * 997 * t),
    (t) => [.15, .08, .04, .02].reduce((v, a, i) => v + a * Math.exp(-t * (.2 + i * .08)) * Math.sin(2 * Math.PI * 220 * (i + 1) * t), 0),
    (t) => .08 * (Math.sin(2 * Math.PI * 130.81 * t) + Math.sin(2 * Math.PI * 164.81 * t) + Math.sin(2 * Math.PI * 196 * t)),
    () => 0,
  ];
  for (const signal of signals) {
    const settings = defaults(), next = structuredClone(settings);
    Object.assign(next.modules.motion.params, { amount: 100, wow: 5.9, flutter: 60 });
    const result = renderMotion({ settings, signal, update: { frame: 44160, settings: next } });
    assertFinite(assert, result); assert.equal(result.core.guardFrames, 0);
    for (let i = 1; i < result.output[0].length; i++)
      assert.ok(Math.abs(result.output[0][i] - result.output[0][i - 1]) < .05, 'unexpected discontinuity');
  }
});

test('safety guard remains finite under adversarial control automation', () => {
  const { MotionDSP } = loadDSP();
  const core = new MotionDSP(44100, 2 ** 18, isolated(3, .1, 1, 60));
  for (let i = 0; i < 44100 * 40; i++) {
    if (i % 8192 === 0) core.set(isolated((i / 8192) % 2 ? .1 : 3, (i / 8192) % 2 ? .1 : 5.9, 1, 60));
    core.next();
    assert.ok(Number.isFinite(core.delay) && core.delay > 2 / 44100 && core.delay < (2 ** 18 - 2) / 44100);
    assert.ok(core.speed >= .96 - 1e-8 && core.speed <= 1.04 + 1e-8);
  }
});

test('all old settings and factory presets are updated to calibrated parameters, without a legacy mode', () => {
  for (const depth of [0, .05, .08, .2, .35, .4, 1]) {
    const old = defaults(); delete old.motionVersion;
    delete old.modules.motion.params.amount;
    old.modules.motion.params.depth = depth;
    const migrated = sanitizeSettings(old);
    assert.equal(migrated.motionVersion, 2);
    near(migrated.modules.motion.params.amount, Math.min(100, 65 * Math.sqrt(depth / .2)));
    assert.equal(migrated.modules.motion.params.depth, undefined);
    assert.deepEqual(migrated.modules.noise, old.modules.noise);
    assert.equal(migrated.age, old.age); assert.equal(migrated.deck, old.deck);
    assert.deepEqual(sanitizeSettings(migrated), migrated);
  }
  const amounts = [65, 75, 80, 35, 70, 90, 60, 20];
  for (const [index, preset] of factoryPresets.entries()) {
    assert.equal(preset.settings.motionVersion, 2);
    assert.equal(preset.settings.modules.motion.params.amount, amounts[index]);
    assert.equal(preset.settings.modules.motion.params.depth, undefined);
    assert.deepEqual(sanitizeSettings(preset.settings), preset.settings);
  }
});
