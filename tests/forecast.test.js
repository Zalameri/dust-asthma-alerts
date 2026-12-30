import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildUrl, fetchForecast, parseResponse } from '../src/forecast.js';

const sample = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'open-meteo-shape.json'), 'utf8'));

test('buildUrl asks for the four hourly variables with automatic timezone', () => {
  const u = new URL(buildUrl(21.5432, 39.1712));
  assert.equal(u.hostname, 'air-quality-api.open-meteo.com');
  assert.equal(u.searchParams.get('latitude'), '21.54');
  assert.equal(u.searchParams.get('longitude'), '39.17');
  assert.equal(u.searchParams.get('hourly'), 'pm10,pm2_5,dust,ozone');
  assert.equal(u.searchParams.get('timezone'), 'auto');
});
test('buildUrl refuses impossible coordinates', () => {
  assert.throws(() => buildUrl(91, 0), /bad-coordinates/);
  assert.throws(() => buildUrl(NaN, 0), /bad-coordinates/);
  assert.throws(() => buildUrl(10, 181), /bad-coordinates/);
});
test('parseResponse keeps numbers, turns null/negative/odd values into null', () => {
  const fc = parseResponse(sample);
  assert.equal(fc.time.length, 6);
  assert.equal(fc.utcOffsetSeconds, 10800);
  assert.deepEqual(fc.pm10, [40.5, 55, null, 300.2, null, 12]);
  assert.equal(fc.dust[3], 250);
});
test('parseResponse rejects malformed responses', () => {
  assert.throws(() => parseResponse(null), /bad-response/);
  assert.throws(() => parseResponse({}), /bad-response/);
  assert.throws(() => parseResponse({ hourly: { time: [] } }), /bad-response/);
  const short = structuredClone(sample); short.hourly.dust.pop();
  assert.throws(() => parseResponse(short), /bad-response/);
  const badTime = structuredClone(sample); badTime.hourly.time[0] = 'yesterday';
  assert.throws(() => parseResponse(badTime), /bad-response/);
});
test('fetchForecast uses the injected fetch and reports HTTP errors', async () => {
  let asked;
  const ok = async (url) => { asked = url; return { ok: true, json: async () => sample }; };
  const fc = await fetchForecast(21.54, 39.17, ok);
  assert.match(asked, /latitude=21.54/);
  assert.equal(fc.pm10.length, 6);
  await assert.rejects(fetchForecast(21.54, 39.17, async () => ({ ok: false, status: 429 })), /http-429/);
  await assert.rejects(fetchForecast(21.54, 39.17, async () => { throw new Error('offline'); }), /offline/);
});
test('fetchForecast gives up after the timeout', async () => {
  const hang = (url, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))));
  await assert.rejects(fetchForecast(21.54, 39.17, hang, 20), /aborted/);
});
