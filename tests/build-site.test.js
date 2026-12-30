import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite, siteFiles } from '../scripts/build-site.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
test('the Pages build copies the shell files plus sw.js, and no tests or docs', () => {
  const out = mkdtempSync(join(tmpdir(), 'daa-site-'));
  try {
    buildSite(root, out);
    for (const f of siteFiles(root)) assert.ok(existsSync(join(out, f)), f);
    assert.ok(existsSync(join(out, 'sw.js')) && existsSync(join(out, 'index.html')));
    assert.ok(!existsSync(join(out, 'tests')) && !existsSync(join(out, 'package.json')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});
