import test from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/storage.js';
import { fakeStorage } from './helpers.js';

test('profile round-trips and bad stored JSON falls back to defaults', () => {
  const st = fakeStorage();
  assert.deepEqual(s.loadProfile(st), { condition: 'none', sensitiveAge: false });
  s.saveProfile(st, { condition: 'asthma', sensitiveAge: true });
  assert.deepEqual(s.loadProfile(st), { condition: 'asthma', sensitiveAge: true });
  st.setItem('daa.profile', '{not json');
  assert.deepEqual(s.loadProfile(st), { condition: 'none', sensitiveAge: false });
  st.setItem('daa.profile', JSON.stringify({ condition: 'hacker' }));
  assert.equal(s.loadProfile(st).condition, 'none');
});
test('place: known city by id, GPS position rounded, garbage falls back to Jeddah', () => {
  const st = fakeStorage();
  assert.equal(s.loadPlace(st).id, 'jeddah');
  s.savePlace(st, { id: 'riyadh', lat: 1, lon: 2 });
  assert.equal(s.loadPlace(st).name, 'الرياض');
  s.savePlace(st, { id: 'gps', lat: 21.54321, lon: 39.17654 });
  assert.deepEqual(s.loadPlace(st), { id: 'gps', name: 'موقعي', lat: 21.54, lon: 39.18 });
  s.savePlace(st, { id: 'gps', lat: 500, lon: 0 });
  assert.equal(s.loadPlace(st).id, 'jeddah');
  st.setItem('daa.place', '"x"');
  assert.equal(s.loadPlace(st).id, 'jeddah');
});
test('cache is only returned for the same place', () => {
  const st = fakeStorage();
  const jeddah = s.loadPlace(st);
  const fc = { time: ['2026-12-30T00:00'], pm10: [1], pm2_5: [1], dust: [1], ozone: [1] };
  s.saveCache(st, jeddah, fc, '2026-12-30T06:00:00.000Z');
  assert.equal(s.loadCache(st, jeddah).fetchedAt, '2026-12-30T06:00:00.000Z');
  assert.equal(s.loadCache(st, { id: 'riyadh', lat: 24.71, lon: 46.68 }), null);
  st.setItem('daa.cache', JSON.stringify({ placeId: 'jeddah', lat: 21.54, lon: 39.17, forecast: 'oops' }));
  assert.equal(s.loadCache(st, jeddah), null);
});
test('notified list keeps only strings and the last 30', () => {
  const st = fakeStorage();
  st.setItem('daa.notified', JSON.stringify(['a', 3, null, 'b']));
  assert.deepEqual(s.loadNotified(st), ['a', 'b']);
  s.saveNotified(st, Array.from({ length: 40 }, (_, i) => `t${i}`));
  assert.equal(s.loadNotified(st).length, 30);
  assert.equal(s.loadNotified(st)[29], 't39');
});
