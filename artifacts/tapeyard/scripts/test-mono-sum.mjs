import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { defaults, moduleDefinitions, sanitizeSettings } from '../src/audio/settings.ts';

const source = readFileSync(new URL('../src/audio/tape-worklet.js', import.meta.url), 'utf8');

function createProcessor(id, settings, { sampleRate = 44100, seconds = 0.25 } = {}) {
  let Processor;
  vm.runInNewContext(source, {
    sampleRate,
    currentTime: 0,
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor(_name, value) { Processor = value; },
  });
  return new Processor({ processorOptions: { id, settings, duration: seconds, start: 0, offset: 0 } });
}

function runChain(ids, settings, signalL, signalR, { sampleRate = 44100, seconds = 0.25 } = {}) {
  const frames = Math.round(sampleRate * seconds);
  let buf = [new Float32Array(frames), new Float32Array(frames)];
  for (let i = 0; i < frames; i++) {
    const t = i / sampleRate;
    buf[0][i] = signalL(t);
    buf[1][i] = signalR(t);
  }
  for (const id of ids) {
    if (settings.modules[id]?.bypass) continue;
    const p = createProcessor(id, settings, { sampleRate, seconds });
    const next = [new Float32Array(frames), new Float32Array(frames)];
    for (let f = 0; f < frames; f += 128) {
      const inp = [new Float32Array(128), new Float32Array(128)];
      const len = Math.min(128, frames - f);
      inp[0].set(buf[0].subarray(f, f + len));
      inp[1].set(buf[1].subarray(f, f + len));
      const out = [new Float32Array(128), new Float32Array(128)];
      p.process([inp], [out]);
      next[0].set(out[0].subarray(0, len), f);
      next[1].set(out[1].subarray(0, len), f);
    }
    buf = next;
  }
  return buf;
}

function sideRms([l, r], from = Math.floor(l.length * 0.2)) {
  let sum = 0;
  for (let i = from; i < l.length; i++) {
    const side = (l[i] - r[i]) * 0.5;
    sum += side * side;
  }
  return Math.sqrt(sum / (l.length - from));
}

test('Mono sum is a continuous 0–100% control', () => {
  const stereo = moduleDefinitions.find((m) => m.id === 'stereo');
  const mono = stereo?.controls.find((c) => c.key === 'mono');
  assert.ok(mono);
  assert.equal(mono.min, 0);
  assert.equal(mono.max, 100);
  assert.equal(mono.step, 1);
  assert.equal(mono.unit, '%');
});

test('Mono sum smoothly collapses stereo from 0% through 50% to true 100% mono across the full chain', () => {
  const left = (t) => 0.4 * Math.sin(2 * Math.PI * 440 * t);
  const right = (t) => 0.4 * Math.sin(2 * Math.PI * 660 * t);

  const make = (mono, { age = 60, bypassRoom = false } = {}) => {
    const s = defaults();
    s.age = age;
    s.modules.stereo.params.width = 100;
    s.modules.stereo.params.crosstalk = 0;
    s.modules.stereo.params.mono = mono;
    s.modules.response.params.azimuth = 4;
    s.modules.noise.params.hiss = -35;
    s.modules.room.bypass = bypassRoom;
    return sanitizeSettings(s);
  };

  const fullChain = ['stereo', 'response', 'noise', 'room'];
  const s0 = sideRms(runChain(fullChain, make(0), left, right));
  const s50 = sideRms(runChain(fullChain, make(50), left, right));
  const out100 = runChain(fullChain, make(100), left, right);
  const s100 = sideRms(out100);

  assert.ok(s0 > 0.15, `expected strong stereo at 0%, got ${s0}`);
  assert.ok(s50 < s0 * 0.7 && s50 > s0 * 0.3, `expected smooth partial sum at 50%: s0=${s0}, s50=${s50}`);
  assert.equal(s100, 0, '100% mono sum must produce identical L and R even with stereo noise and azimuth');

  // Still works when Room is bypassed and when Age is 0
  const s100NoRoom = sideRms(runChain(['stereo', 'room'], make(100, { bypassRoom: true }), left, right));
  assert.equal(s100NoRoom, 0, '100% mono sum must still collapse stereo when room is bypassed');

  const s50Age0 = sideRms(runChain(['stereo', 'room'], make(50, { age: 0 }), left, right));
  const s0Age0 = sideRms(runChain(['stereo', 'room'], make(0, { age: 0 }), left, right));
  assert.ok(Math.abs(s50Age0 / s0Age0 - 0.5) < 0.01, `Age 0 at 50% should halve side energy: ratio=${s50Age0 / s0Age0}`);
});
