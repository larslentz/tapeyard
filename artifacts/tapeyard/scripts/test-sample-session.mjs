import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('the sample action downloads the supplied MP3, decodes locally, guards duplicates, and recovers from errors', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const bytes = readFileSync(path.join(root, 'src/assets/pastoral-breakbeat-sample.mp3'));
  const digest = (data) => createHash('sha256').update(data).digest('hex');
  const originalFetch = globalThis.fetch;
  const originalOfflineContext = globalThis.OfflineAudioContext;
  const originalAudioContext = globalThis.AudioContext;
  let requests = 0;
  let decodes = 0;
  let fail = false;
  const server = await createServer({
    configFile: false,
    root,
    cacheDir: '/tmp/tapeyard-sample-test',
    resolve: { alias: { '@': path.join(root, 'src') } },
    server: { middlewareMode: true },
    appType: 'custom',
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    globalThis.fetch = async (url) => {
      requests++;
      assert.ok(String(url).includes('pastoral-breakbeat-sample.mp3'));
      return fail
        ? new Response('Unavailable', { status: 503 })
        : new Response(bytes, { headers: { 'Content-Type': 'audio/mpeg' } });
    };
    globalThis.OfflineAudioContext = class {
      async decodeAudioData(data) {
        decodes++;
        assert.equal(digest(Buffer.from(data)), digest(bytes), 'decode the exact supplied sample bytes');
        return { duration: 32.832, length: 1447891, sampleRate: 44100, numberOfChannels: 2 };
      }
    };
    globalThis.AudioContext = class {
      constructor() { throw new Error('Loading a sample must not start playback'); }
    };
    const { useTape } = await server.ssrLoadModule('/src/hooks/use-tape.ts');
    let tape;
    function Harness() {
      tape = useTape();
      return null;
    }
    renderToStaticMarkup(React.createElement(Harness));

    const pending = tape.loadSample();
    assert.equal(await tape.loadSample(), undefined, 'ignore a duplicate click while busy');
    assert.equal(await pending, true);
    assert.equal(requests, 1);
    assert.equal(decodes, 1);

    fail = true;
    assert.equal(await tape.loadSample(), undefined, 'network errors must not report success');
    assert.equal(decodes, 1);
    fail = false;
    assert.equal(await tape.loadSample(), true, 'clear the busy lock after an error so retry works');
    assert.equal(decodes, 2);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalOfflineContext === undefined) delete globalThis.OfflineAudioContext;
    else globalThis.OfflineAudioContext = originalOfflineContext;
    if (originalAudioContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = originalAudioContext;
    await server.close();
  }
});
