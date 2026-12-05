import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { defaults, sanitizeSettings, factoryPresets } from '../src/audio/settings.ts';

test('preset migration/import/export and preview/export graph parameter delivery', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const oldStorage = globalThis.localStorage, oldAudio = globalThis.AudioContext;
  const oldOffline = globalThis.OfflineAudioContext, oldWorklet = globalThis.AudioWorkletNode;
  const storage = new Map(), captures = [], modules = [];
  let holdInitialization = false, release;
  globalThis.localStorage = { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };
  class Node {
    constructor() { this.gain = { value: 1, setTargetAtTime() {} }; this.fftSize = 2048; }
    connect(node) { return node; }
    disconnect() {}
    start() {}
    stop() {}
    getFloatTimeDomainData(data) { data.fill(0); }
  }
  class Context {
    constructor(options) {
      this.currentTime = 12; this.sampleRate = options?.sampleRate ?? 44100;
      this.destination = new Node();
      this.audioWorklet = { addModule: async (url) => {
        modules.push(url);
        if (holdInitialization) await new Promise(resolve => { release = resolve; });
      } };
    }
    createGain() { return new Node(); }
    createAnalyser() { return new Node(); }
    createWaveShaper() { return new Node(); }
    createBufferSource() { return new Node(); }
    async resume() {}
    async close() {}
  }
  globalThis.AudioContext = Context;
  globalThis.OfflineAudioContext = class extends Context {
    constructor(channels, length, rate) { super({ sampleRate: rate }); this.currentTime = 0; this.length = length; }
    async startRendering() { return { sampleRate: this.sampleRate, length: this.length, duration: this.length / this.sampleRate }; }
  };
  globalThis.AudioWorkletNode = class extends Node {
    constructor(context, name, options) {
      super(); this.options = structuredClone(options.processorOptions); this.messages = [];
      this.port = { postMessage: (data) => this.messages.push(structuredClone(data)), close() {} };
      captures.push(this);
    }
  };
  const server = await createServer({
    configFile: false, root, cacheDir: '/tmp/tapeyard-motion-migration-test',
    resolve: { alias: { '@': path.join(root, 'src') } },
    server: { middlewareMode: true }, appType: 'custom', esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  let engine;
  try {
    const { ModulesPanel } = await server.ssrLoadModule('/src/components/tape/modules-panel.tsx');
    const { TooltipProvider } = await server.ssrLoadModule('/src/components/ui/tooltip.tsx');
    const markup = renderToStaticMarkup(React.createElement(TooltipProvider, null,
      React.createElement(ModulesPanel, { settings: factoryPresets[0].settings, setSettings() {} })));
    assert.match(markup, /Wow \/ Flutter Amount/);
    assert.match(markup, /Wow 0\.505%/);
    assert.match(markup, /Flutter 0\.168%/);
    assert.doesNotMatch(markup, /Use calibrated Amount|Legacy sound preserved|Wow \/ flutter depth/);
    const { readStore, writeStore, parsePresetJson, presetJson } = await server.ssrLoadModule('/src/hooks/use-presets.ts');
    const legacy = defaults(); delete legacy.motionVersion;
    delete legacy.modules.motion.params.amount; legacy.modules.motion.params.depth = .2;
    const record = { id: 'saved', name: 'Saved tape', era: '1985', settings: legacy };
    const raw = JSON.stringify([record]);
    storage.set('tapeyard.presets.v1', raw);
    const loaded = readStore();
    assert.equal(loaded[0].settings.motionVersion, 2);
    assert.equal(loaded[0].settings.modules.motion.params.amount, 65);
    assert.equal(loaded[0].settings.modules.motion.params.depth, undefined);
    assert.equal(storage.get('tapeyard.presets.v1'), raw, 'reading must not overwrite user data');
    writeStore(loaded);
    const updated = JSON.parse(storage.get('tapeyard.presets.v1'));
    assert.equal(updated.length, 1);
    assert.equal(updated[0].id, record.id); assert.equal(updated[0].name, record.name);
    assert.equal(updated[0].settings.motionVersion, 2);
    assert.equal(updated[0].settings.modules.motion.params.amount, 65);
    assert.deepEqual(readStore(), loaded, 'in-place preset update must be idempotent');

    const modern = { ...record, settings: defaults() };
    const exported = presetJson([loaded[0], modern]);
    assert.equal(JSON.parse(exported).version, 2);
    const roundTrip = parsePresetJson(exported);
    assert.deepEqual(roundTrip.map(p => p.settings), [loaded[0].settings, modern.settings]);
    for (const format of [{ version: 1, presets: [record] }, [record], record, legacy]) {
      const presets = parsePresetJson(JSON.stringify(format));
      assert.equal(presets[0].settings.motionVersion, 2);
      assert.equal(presets[0].settings.modules.motion.params.amount, 65);
      assert.equal(presets[0].settings.modules.motion.params.depth, undefined);
    }
    assert.throws(() => parsePresetJson('{"version":99,"presets":[]}'), /unsupported/);
    assert.throws(() => sanitizeSettings({ ...defaults(), motionVersion: 99 }), /unsupported/);
    const unsupported = JSON.stringify([{ ...record, settings: { ...defaults(), motionVersion: 99 } }]);
    storage.set('tapeyard.presets.v1', unsupported);
    assert.throws(() => readStore(), /unsupported/);
    assert.equal(storage.get('tapeyard.presets.v1'), unsupported, 'reject future data without overwriting it');

    const { TapeEngine } = await server.ssrLoadModule('/src/audio/engine.ts');
    engine = new TapeEngine();
    engine.buffer = { duration: .2, sampleRate: 44100, length: 8820 };
    const settings = defaults();
    await engine.play(settings);
    const preview = captures.find(n => n.options.id === 'motion');
    assert.deepEqual(preview.options.settings, settings);
    assert.equal(preview.options.motionOffset, 0);
    assert.equal(preview.options.motionStart, 12.025);
    const next = structuredClone(settings); next.modules.motion.params.amount = 95;
    engine.update(next);
    assert.deepEqual(preview.messages.at(-1).settings, sanitizeSettings(next), 'live edits must reach the active worklet port');
    assert.equal(captures.length, 12, 'live updates must not rebuild the running graph');
    engine.pause();
    await engine.render(settings, () => {});
    const offline = captures.filter(n => n.options.id === 'motion')[1];
    assert.deepEqual(offline.options.settings, preview.options.settings);
    assert.equal(offline.options.motionStart, 0);
    assert.equal(offline.options.motionOffset, 0);
    assert.equal(modules[0], modules[1], 'preview and export must load the same worklet asset');
    engine.dispose();
    engine = new TapeEngine();
    engine.buffer = { duration: .2, sampleRate: 44100, length: 8820 };
    holdInitialization = true;
    const starting = engine.play(settings);
    await Promise.resolve(); await Promise.resolve();
    assert.equal(typeof release, 'function');
    engine.update(next);
    release();
    await starting;
    const initialized = captures.filter(n => n.options.id === 'motion').at(-1);
    assert.deepEqual(initialized.messages.at(-1).settings, sanitizeSettings(next), 'do not lose edits during asynchronous graph startup');
  } finally {
    engine?.dispose();
    await server.close();
    globalThis.localStorage = oldStorage; globalThis.AudioContext = oldAudio;
    globalThis.OfflineAudioContext = oldOffline; globalThis.AudioWorkletNode = oldWorklet;
  }
});
