import test from 'node:test';
import assert from 'node:assert/strict';
import { ageHours, staleWarning, STALE_AFTER_HOURS } from '../src/freshness.js';

const T0 = Date.parse('2026-12-31T10:00:00Z');
const at = (h) => new Date(T0 - h * 3600000).toISOString();

test('ageHours counts whole hours and never goes negative', () => {
  assert.equal(ageHours(at(0), T0), 0);
  assert.equal(ageHours(at(5.5), T0), 5);
  assert.equal(ageHours(at(-3), T0), 0); // device clock earlier than the saved time
});
test('ageHours returns null for missing or invalid dates', () => {
  assert.equal(ageHours(null, T0), null);
  assert.equal(ageHours('not a date', T0), null);
  assert.equal(ageHours(12345, T0), null);
  assert.equal(ageHours(at(1), NaN), null);
});
test('a fresh saved forecast gets no warning', () => {
  assert.equal(staleWarning('cache', at(STALE_AFTER_HOURS - 1), T0), null);
});
test('an old saved forecast is warned about, with its age', () => {
  assert.match(staleWarning('cache', at(STALE_AFTER_HOURS), T0), /عمرها 6 ساعات/);
  assert.match(staleWarning('cache', at(30), T0), /أكثر من يوم/);
  assert.match(staleWarning('cache', at(72), T0), /3 أيام/);
});
test('live and demo data are never called stale; a cache with no date gets no warning', () => {
  assert.equal(staleWarning('live', at(100), T0), null);
  assert.equal(staleWarning('demo', at(100), T0), null);
  assert.equal(staleWarning('cache', null, T0), null);
});
