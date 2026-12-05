import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { test } from 'node:test';
import React from 'react';
import { createServer } from 'vite';

test('preset rows stay stable across playback updates and changes reach the running audio graph', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const panel = readFileSync(path.join(root, 'src/components/tape/presets-panel.tsx'), 'utf8');
  // Nested component definitions remount the pointer target on every playhead
  // update, potentially replacing it between pointer-down and pointer-up.
  assert.match(panel, /import\s*\{\s*PresetRow\s*\}\s*from/);
  assert.equal((panel.match(/<PresetRow\b/g) || []).length, 2, 'factory and user shelves share the stable row');
  assert.doesNotMatch(panel, /(?:const|function)\s+(?:Row|PresetRow)\b/);

  const server = await createServer({
    configFile: false,
    root,
    cacheDir: '/tmp/tapeyard-live-presets-test',
    resolve: { alias: { '@': path.join(root, 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const { PresetRow } = await server.ssrLoadModule('/src/components/tape/preset-row.tsx');
    const { factoryPresets, moduleDefinitions } = await server.ssrLoadModule('/src/audio/settings.ts');
    const { TapeEngine } = await server.ssrLoadModule('/src/audio/engine.ts');
    function find(node, testId) {
      if (!React.isValidElement(node)) return undefined;
      if (node.props['data-testid'] === testId) return node;
      return React.Children.toArray(node.props.children).map((child) => find(child, testId)).find(Boolean);
    }

    let selected, renamed, deleted;
    const callbacks = {
      onApply: (preset) => { selected = preset; },
      onRename: (preset) => { renamed = preset; },
      onDelete: (preset) => { deleted = preset; },
    };
    for (const preset of factoryPresets) {
      const row = PresetRow({ preset, active: false, ...callbacks });
      const button = find(row, `button-preset-${preset.id}`);
      assert.equal(button.props.disabled, undefined);
      assert.equal(button.props['aria-pressed'], false);
      button.props.onClick();
      assert.equal(selected, preset);
      const activeRow = PresetRow({ preset, active: true, ...callbacks });
      assert.equal(find(activeRow, `button-preset-${preset.id}`).props['aria-pressed'], true);
    }
    const user = { ...factoryPresets[0], id: 'saved-preset', user: true };
    const userRow = PresetRow({ preset: user, active: false, ...callbacks });
    find(userRow, 'button-preset-saved-preset').props.onClick();
    find(userRow, 'button-rename-saved-preset').props.onClick();
    find(userRow, 'button-delete-saved-preset').props.onClick();
    assert.equal(selected, user);
    assert.equal(renamed, user);
    assert.equal(deleted, user);

    const engine = new TapeEngine();
    let updates = [];
    const gain = () => ({ gain: { setTargetAtTime() {} } });
    const graph = {
      start: 0,
      duration: 32,
      modules: moduleDefinitions.map(({ id }) => ({
        update(settings) { updates.push({ id, settings }); },
      })),
      dryMix: gain(), wetMix: gain(), level: gain(), ghost: gain(),
    };
    engine.context = { currentTime: 5 };
    engine.buffer = { duration: 32 };
    engine.graph = graph;
    engine.playing = true;
    for (const preset of factoryPresets) {
      updates = [];
      engine.update(preset.settings);
      assert.equal(engine.graph, graph, 'reuse the running graph when the side gap is unchanged');
      assert.equal(engine.playing, true, 'do not pause playback');
      assert.equal(engine.position, 5, 'do not rewind the track');
      assert.equal(updates.length, moduleDefinitions.length);
      for (const { id, settings } of updates) {
        assert.deepEqual(settings.modules[id], preset.settings.modules[id]);
        assert.equal(settings.age, preset.settings.age);
      }
    }
  } finally {
    await server.close();
  }
});
