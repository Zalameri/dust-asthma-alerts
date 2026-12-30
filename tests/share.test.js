import test from 'node:test';
import assert from 'node:assert/strict';
import { buildShareText } from '../src/share.js';
import { analyse } from '../src/risk.js';
import { demoForecast } from '../src/demo.js';
import { makeForecast } from './helpers.js';

const NOW = '2026-12-30T10:00';
const profile = { condition: 'none', sensitiveAge: false };

test('demo storm: message names the city, the alert time and says the data is not real', () => {
  const a = analyse(demoForecast(NOW), profile, NOW);
  const t = buildShareText('الرياض', a, NOW, 'demo');
  assert.match(t, /^⚠️ بيانات تجريبية/);
  assert.match(t, /الهواء في الرياض الآن/);
  assert.match(t, /تنبيه غبار/);
  assert.match(t, /غداً|غدا/);
  assert.match(t, /ليس نصيحة طبية/);
});
test('calm forecast: says there is no episode and gives no alert line', () => {
  const a = analyse(makeForecast('2026-12-30T00:00', 72, () => ({})), profile, NOW);
  const t = buildShareText('جدة', a, NOW, 'live');
  assert.match(t, /لا توجد فترات غبار مرتفعة/);
  assert.doesNotMatch(t, /تنبيه غبار/);
  assert.doesNotMatch(t, /بيانات تجريبية/);
});
test('cached forecast is labelled as possibly outdated', () => {
  const a = analyse(makeForecast('2026-12-30T00:00', 72, () => ({})), profile, NOW);
  assert.match(buildShareText('جدة', a, NOW, 'cache'), /قد لا يكون محدّثاً/);
});
test('an empty analysis gives an empty string', () => {
  assert.equal(buildShareText('جدة', { empty: true }, NOW), '');
  assert.equal(buildShareText('جدة', null, NOW), '');
});
test('place names are kept as plain text (never parsed) and the message stays short', () => {
  const a = analyse(demoForecast(NOW), profile, NOW);
  const t = buildShareText('<b>x</b>', a, NOW, 'live');
  assert.ok(t.includes('<b>x</b>')); // plain text: the UI sends it with textContent/share, never innerHTML
  assert.ok(t.length < 400);
});
