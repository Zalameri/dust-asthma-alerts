import test from 'node:test';
import assert from 'node:assert/strict';
import { addHours, dayDiff, dayLabel, fmtHour, localNow, parseLocal, weekday } from '../src/time.js';

test('addHours crosses midnight, month and year', () => {
  assert.equal(addHours('2026-12-30T23:00', 1), '2026-12-31T00:00');
  assert.equal(addHours('2026-12-31T23:00', 2), '2027-01-01T01:00');
  assert.equal(addHours('2026-03-01T00:00', -1), '2026-02-28T23:00');
});
test('parseLocal rejects strings that are not local timestamps', () => {
  assert.throws(() => parseLocal('tomorrow'));
  assert.equal(parseLocal('2026-12-30T14:00').h, 14);
});
test('fmtHour uses Arabic AM/PM markers', () => {
  assert.equal(fmtHour('2026-12-30T00:00'), '12 ص');
  assert.equal(fmtHour('2026-12-30T09:00'), '9 ص');
  assert.equal(fmtHour('2026-12-30T12:00'), '12 م');
  assert.equal(fmtHour('2026-12-30T16:00'), '4 م');
});
test('dayLabel is relative to now, then falls back to the weekday', () => {
  const now = '2026-12-30T10:00'; // a Wednesday
  assert.equal(dayLabel('2026-12-30T20:00', now), 'اليوم');
  assert.equal(dayLabel('2026-12-31T01:00', now), 'غداً');
  assert.equal(dayLabel('2027-01-01T01:00', now), 'الجمعة');
  assert.equal(weekday('2026-12-30T00:00'), 'الأربعاء');
  assert.equal(dayDiff('2026-12-30T23:00', '2027-01-01T00:00'), 2);
});
test('localNow applies the location offset', () => {
  assert.equal(localNow(Date.UTC(2026, 11, 30, 21, 30), 10800), '2026-12-31T00:30');
});
