import test from 'node:test';
import assert from 'node:assert/strict';
import { demoForecast } from '../src/demo.js';
import { analyse } from '../src/risk.js';
import { parseResponse } from '../src/forecast.js';

const now = '2026-12-30T09:10';
test('demo data has the Open-Meteo shape and is deterministic', () => {
  const a = demoForecast(now), b = demoForecast(now);
  assert.deepEqual(a, b);
  assert.equal(a.time.length, 72);
  const asApi = { utc_offset_seconds: 10800, hourly: { time: a.time, pm10: a.pm10, pm2_5: a.pm2_5, dust: a.dust, ozone: a.ozone } };
  assert.equal(parseResponse(asApi).time.length, 72);
});
test('demo scenario: calm now, a dust storm tomorrow afternoon blamed on dust', () => {
  const a = analyse(demoForecast(now), { condition: 'none' }, now);
  assert.equal(a.current.level, 0);
  assert.equal(a.alerts.length, 1);
  assert.equal(a.alerts[0].cause, 'dust');
  assert.equal(a.alerts[0].peakLevel, 3);
  assert.equal(a.alerts[0].peakTime, '2026-12-31T15:00');
});
test('the same storm alerts an asthmatic profile earlier or equally early', () => {
  const storm = (profile) => analyse(demoForecast(now), { condition: profile }, now).alerts.find((a) => a.peakLevel === 3);
  const none = storm('none'), asthma = storm('asthma-poor');
  assert.ok(asthma.start <= none.start);
  assert.ok(asthma.end >= none.end);
});
