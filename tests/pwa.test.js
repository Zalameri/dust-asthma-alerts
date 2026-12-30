import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
const read = (f) => readFileSync(join(root, f), 'utf8');

test('manifest is installable: name, standalone, RTL Arabic, start_url', () => {
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'ar');
  assert.equal(manifest.dir, 'rtl');
  assert.ok(existsSync(join(root, manifest.start_url)));
  assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
});
test('manifest icons exist as real PNGs of the declared size', () => {
  const sizes = manifest.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  for (const i of manifest.icons) {
    const buf = readFileSync(join(root, i.src));
    assert.equal(buf.subarray(1, 4).toString(), 'PNG');
    assert.equal(`${buf.readUInt32BE(16)}x${buf.readUInt32BE(16)}`, i.sizes);
  }
});
test('index.html is RTL, has a viewport, the manifest and the disclaimer', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /rel="manifest"/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /ليس نصيحة طبية/);
});
test('every file the service worker caches exists, and every src module is cached', () => {
  const list = read('sw.js').match(/const FILES = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  for (const f of list) assert.ok(f === './' || existsSync(join(root, f)), `${f} missing`);
  for (const f of readdirSync(join(root, 'src'))) assert.ok(list.includes(`src/${f}`), `src/${f} is not cached by the service worker`);
});
test('the service worker never caches cross-origin forecast requests', () => {
  assert.match(read('sw.js'), /url\.origin !== self\.location\.origin\) return/);
});
test('app code never uses innerHTML (XSS guard)', () => {
  for (const f of readdirSync(join(root, 'src'))) assert.doesNotMatch(read(`src/${f}`), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(/, f);
});
test('the only host the app talks to is the Open-Meteo air-quality API', () => {
  const hosts = new Set();
  for (const f of readdirSync(join(root, 'src'))) for (const m of read(`src/${f}`).matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) hosts.add(m[1]);
  assert.deepEqual([...hosts].filter((h) => h !== 'www.w3.org'), ['air-quality-api.open-meteo.com']);
});
