// Fail CI if the published subpath or offline audio dependencies are missing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../dist/public');
const base = `${(process.env.BASE_PATH || '/').replace(/\/+$/, '')}/`;
const read = (name) => readFileSync(join(root, name), 'utf8');
const html = read('index.html');
const manifest = JSON.parse(read('manifest.webmanifest'));
const worker = read('sw.js');
const files = readdirSync(join(root, 'assets'));
// Only the owner's explicit public demo may ship; user-loaded recordings
// must never become part of the published site.
const sample = files.find((file) => /^pastoral-breakbeat-sample-[\w-]+\.mp3$/.test(file));
assert.ok(sample, 'Missing public sample session MP3');
const samplePath = join(root, 'assets', sample);
const sampleSource = resolve(dirname(fileURLToPath(import.meta.url)), '../src/assets/pastoral-breakbeat-sample.mp3');
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
assert.equal(sha256(samplePath), sha256(sampleSource), 'Public sample must match the supplied recording');
assert.ok(worker.includes(sample), 'Public sample is not precached for offline use');
const localAsset = (url) => {
  assert.ok(url.startsWith(base), `Asset escaped the Pages base path: ${url}`);
  assert.ok(existsSync(join(root, url.slice(base.length).split(/[?#]/)[0])), `Missing asset: ${url}`);
};

for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (/^(?:https?:|data:|#)/.test(url)) continue;
  localAsset(url);
}
assert.equal(manifest.start_url, base, 'PWA start URL must use the Pages base path');
assert.equal(manifest.scope, base, 'PWA scope must use the Pages base path');
for (const icon of manifest.icons) {
  // Vite PWA manifest icons can be relative to the manifest URL.
  localAsset(icon.src.startsWith('/') ? icon.src : base + icon.src);
}
const worklet = files.find((file) => /^tape-worklet-.*\.js$/.test(file));
assert.ok(worklet, 'Missing emitted audio worklet');
assert.ok(worker.includes(worklet), 'Audio worklet is not precached for offline use');
const js = files.filter((file) => file.endsWith('.js'));
assert.ok(js.length > 1, 'Missing lazy-loaded MP3 encoder');
for (const file of js) {
  assert.ok(worker.includes(file), `JavaScript chunk is not precached: ${file}`);
}
assert.ok(files.some((file) => /\.woff2?$/.test(file)), 'Missing locally bundled fonts');
assert.ok(!html.includes('/@vite/client'), 'Development client leaked into production');
assert.ok(!html.includes('replit-dev-banner'), 'Development banner leaked into production');
function checkFiles(dir) {
  for (const name of readdirSync(dir)) {
    assert.ok(!name.startsWith('.'), `Unexpected hidden file in Pages artifact: ${name}`);
    const path = join(dir, name);
    if (statSync(path).isDirectory()) checkFiles(path);
    else if (path !== samplePath) assert.ok(!/\.(?:wav|mp3|flac|aiff?|m4a|ogg|env)$/i.test(name), `Unexpected private/audio file in Pages artifact: ${name}`);
  }
}
checkFiles(root);
console.log(`Pages build verified at ${base}: app, icons, fonts, worklet, MP3 chunks and offline cache.`);
