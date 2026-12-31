import test from 'node:test';
import assert from 'node:assert/strict';
import { explainHour, explainLines } from '../src/explain.js';
import { analyse, factorFor } from '../src/risk.js';
import { makeForecast } from './helpers.js';

const NOW = '2026-12-31T10:00';

test('explains the pollutant that decided the level, with its value and scaled limits', () => {
  const fc = makeForecast('2026-12-31T10:00', 4, () => ({ pm10: 100, pm2_5: 10, dust: 90 }));
  const a = analyse(fc, { condition: 'asthma' }, NOW); // factor 0.8
  const ex = explainHour(a.current, a.factor);
  assert.equal(ex.metric, 'pm10');
  assert.equal(ex.value, 100);
  assert.equal(ex.level, 2);
  assert.deepEqual(ex.limits, [36, 60, 120]);
  assert.equal(ex.nextLevelAt, 120);
  assert.equal(ex.whoGuideline, 45);
});
test('limits shrink for a more sensitive profile', () => {
  const fc = makeForecast('2026-12-31T10:00', 2, () => ({ pm2_5: 30 }));
  const none = explainHour(analyse(fc, { condition: 'none' }, NOW).current, 1);
  const poor = explainHour(analyse(fc, { condition: 'asthma-poor' }, NOW).current, factorFor({ condition: 'asthma-poor' }));
  assert.ok(poor.limits[0] < none.limits[0]);
  assert.ok(poor.level > none.level);
});
test('level 3 has no next threshold', () => {
  const fc = makeForecast('2026-12-31T10:00', 2, () => ({ pm10: 400, dust: 380 }));
  const ex = explainHour(analyse(fc, {}, NOW).current, 1);
  assert.equal(ex.level, 3);
  assert.equal(ex.nextLevelAt, null);
  assert.ok(!explainLines(ex).some((l) => l.includes('ويتغيّر')));
});
test('missing data gives null and no text, never invented numbers', () => {
  assert.equal(explainHour(null), null);
  assert.equal(explainHour({ level: null, driver: null, values: {} }), null);
  assert.equal(explainHour({ level: 1, driver: 'pm10', values: { pm10: NaN } }), null);
  assert.deepEqual(explainLines(null), []);
});
test('the text mentions the real numbers', () => {
  const fc = makeForecast('2026-12-31T10:00', 2, () => ({ ozone: 130 }));
  const lines = explainLines(explainHour(analyse(fc, {}, NOW).current, 1));
  assert.ok(lines[0].includes('الأوزون') && lines[0].includes('130'));
  assert.ok(lines.join(' ').includes('100'));
});
