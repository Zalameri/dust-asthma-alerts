import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, assessHour, factorFor, levelOf, normaliseProfile, pendingNotifications } from '../src/risk.js';
import { makeForecast } from './helpers.js';

test('levelOf follows the band edges (inclusive upper limit)', () => {
  assert.equal(levelOf('pm10', 45), 0);
  assert.equal(levelOf('pm10', 45.1), 1);
  assert.equal(levelOf('pm10', 75), 1);
  assert.equal(levelOf('pm10', 150), 2);
  assert.equal(levelOf('pm10', 150.1), 3);
  assert.equal(levelOf('pm2_5', 15), 0);
  assert.equal(levelOf('ozone', 161), 2);
});
test('missing or invalid values give null, never a wrong level', () => {
  for (const v of [null, undefined, NaN, Infinity, '40']) assert.equal(levelOf('pm10', v), null);
  assert.equal(levelOf('co2', 10), null);
});
test('a more sensitive profile gets a higher level for the same air', () => {
  const air = { pm10: 62, pm2_5: 10, ozone: 50 };
  assert.equal(assessHour(air, factorFor({ condition: 'none' })).level, 1);
  assert.equal(assessHour(air, factorFor({ condition: 'asthma' })).level, 2);
  assert.equal(assessHour({ ...air, pm10: 60 }, factorFor({ condition: 'asthma' })).level, 1, 'asthma limit is 60 (75 x 0.8)');
  assert.equal(assessHour(air, factorFor({ condition: 'asthma-poor' })).level, 2);
  assert.ok(factorFor({ condition: 'asthma', sensitiveAge: true }) < factorFor({ condition: 'asthma' }));
});
test('profile input is sanitised', () => {
  assert.deepEqual(normaliseProfile({ condition: '__proto__', sensitiveAge: 'yes' }), { condition: 'none', sensitiveAge: true });
  assert.deepEqual(normaliseProfile(null), { condition: 'none', sensitiveAge: false });
  assert.equal(factorFor({ condition: 'toString' }), 1);
});
test('the worst pollutant decides, and dust is blamed only when it is most of PM10', () => {
  assert.equal(assessHour({ pm10: 200, pm2_5: 20, dust: 160, ozone: 50 }).cause, 'dust');
  assert.equal(assessHour({ pm10: 200, pm2_5: 20, dust: 40, ozone: 50 }).cause, 'particles');
  const o = assessHour({ pm10: 30, pm2_5: 5, dust: 5, ozone: 200 });
  assert.equal(o.level, 2);
  assert.equal(o.cause, 'ozone');
  assert.equal(assessHour({ pm10: null, pm2_5: null, ozone: null }).level, null);
});

const NOW = '2026-12-30T09:30';

test('analyse starts at the current hour and covers 48 hours', () => {
  const fc = makeForecast('2026-12-30T00:00', 96, () => ({}));
  const a = analyse(fc, { condition: 'none' }, NOW);
  assert.equal(a.hours.length, 48);
  assert.equal(a.hours[0].time, '2026-12-30T09:00');
  assert.equal(a.current.level, 0);
});
test('analyse finds the dust episode, its time range and cause', () => {
  const fc = makeForecast('2026-12-30T00:00', 72, (i) => (i >= 38 && i <= 42 ? { pm10: 260, dust: 220, pm2_5: 60 } : {}));
  const a = analyse(fc, { condition: 'none' }, NOW);
  assert.equal(a.alerts.length, 1);
  const al = a.alerts[0];
  assert.equal(al.start, '2026-12-31T14:00');
  assert.equal(al.end, '2026-12-31T19:00');
  assert.equal(al.peakLevel, 3);
  assert.equal(al.cause, 'dust');
  assert.equal(al.ongoing, false);
  assert.equal(al.startsIn, 29);
  assert.equal(a.peak.level, 0, 'nothing bad in the next 24 hours');
});
test('an ongoing episode is marked as ongoing', () => {
  const fc = makeForecast('2026-12-30T00:00', 72, (i) => (i >= 8 && i <= 12 ? { pm10: 180, dust: 150 } : {}));
  const a = analyse(fc, { condition: 'none' }, NOW);
  assert.equal(a.alerts[0].ongoing, true);
  assert.equal(a.current.level, 3);
  assert.equal(a.peak.level, 3);
});
test('one good hour between two bad hours does not split an episode, two do', () => {
  const bad = { pm10: 200, dust: 150 };
  const one = makeForecast('2026-12-30T09:00', 48, (i) => (i === 3 || i === 5 ? bad : {}));
  assert.equal(analyse(one, { condition: 'none' }, NOW).alerts.length, 1);
  const two = makeForecast('2026-12-30T09:00', 48, (i) => (i === 3 || i === 6 ? bad : {}));
  assert.equal(analyse(two, { condition: 'none' }, NOW).alerts.length, 2);
});
test('an asthmatic profile is alerted by air that is only moderate for others', () => {
  const fc = makeForecast('2026-12-30T09:00', 48, (i) => (i >= 4 && i <= 6 ? { pm10: 70, dust: 50 } : {}));
  assert.equal(analyse(fc, { condition: 'none' }, NOW).alerts.length, 0);
  assert.equal(analyse(fc, { condition: 'asthma-poor' }, NOW).alerts.length, 1);
});
test('best window: longest daytime run at the lowest level, never at night', () => {
  const fc = makeForecast('2026-12-30T09:00', 48, (i) => {
    const h = (9 + i) % 24;
    if (h >= 9 && h < 12) return { pm10: 100 }; // level 2 for 9-12 today
    if (h >= 12 && h < 15) return { pm10: 60 }; // level 1
    return { pm10: 30 }; // level 0 otherwise
  });
  const a = analyse(fc, { condition: 'none' }, NOW);
  assert.equal(a.best.level, 0);
  assert.equal(a.best.start, '2026-12-30T15:00');
  assert.equal(a.best.end, '2026-12-30T22:00');
  assert.equal(a.best.allBad, false);
});
test('best window reports "all bad" when no daytime hour is better than high', () => {
  const fc = makeForecast('2026-12-30T09:00', 48, () => ({ pm10: 200, dust: 160 }));
  const a = analyse(fc, { condition: 'none' }, NOW);
  assert.equal(a.best.allBad, true);
});
test('hours with missing data are skipped, and an all-missing forecast is reported as empty', () => {
  const holes = makeForecast('2026-12-30T09:00', 48, (i) => (i === 0 ? { pm10: null, pm2_5: null, ozone: null, dust: null } : {}));
  const a = analyse(holes, { condition: 'none' }, NOW);
  assert.equal(a.current.time, '2026-12-30T10:00');
  const none = makeForecast('2026-12-30T09:00', 48, () => ({ pm10: null, pm2_5: null, ozone: null, dust: null }));
  assert.equal(analyse(none, { condition: 'none' }, NOW).empty, true);
  assert.equal(analyse(makeForecast('2026-12-01T00:00', 24, () => ({})), { condition: 'none' }, NOW).empty, true);
});
test('notifications: only alerts within 24 hours and not already sent', () => {
  const alerts = [{ start: '2026-12-30T12:00', startsIn: 3 }, { start: '2026-12-31T12:00', startsIn: 27 }];
  assert.deepEqual(pendingNotifications(alerts, []).map((a) => a.start), ['2026-12-30T12:00']);
  assert.equal(pendingNotifications(alerts, ['2026-12-30T12:00']).length, 0);
});

test('within one episode, a worse hour of the same level becomes the peak and sets the cause', () => {
  // Hour 0: ozone at level 2 (score ~2.0). Hour 1: dusty PM10 at level 2 (score ~3.1). Same level, higher score wins.
  const fc = makeForecast('2026-12-30T10:00', 4, (i) => (i === 0 ? { ozone: 200 } : i === 1 ? { pm10: 140, dust: 120 } : {}));
  const a = analyse(fc, { condition: 'none' }, '2026-12-30T10:00');
  assert.equal(a.alerts.length, 1);
  assert.equal(a.alerts[0].peakLevel, 2);
  assert.equal(a.alerts[0].peakTime, '2026-12-30T11:00');
  assert.equal(a.alerts[0].cause, 'dust');
});

test('an alert says how many hours until it ends', () => {
  const fc = makeForecast('2026-12-30T00:00', 72, (i) => (i >= 8 && i <= 12 ? { pm10: 180, dust: 150 } : {}));
  const al = analyse(fc, { condition: 'none' }, NOW).alerts[0];
  assert.equal(al.endsIn, 4, 'bad hours 09:00..12:00, so the air is clear again from 13:00');
  assert.equal(al.openEnded, false);
});
test('an alert that lasts to the end of the forecast is marked open-ended, not given a made-up end', () => {
  const fc = makeForecast('2026-12-30T09:00', 48, (i) => (i >= 40 ? { pm10: 180, dust: 150 } : {}));
  const al = analyse(fc, { condition: 'none' }, NOW).alerts[0];
  assert.equal(al.openEnded, true);
});
