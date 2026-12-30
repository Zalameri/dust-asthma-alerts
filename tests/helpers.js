// Builds a forecast object hour by hour from a function, for tests.
import { addHours } from '../src/time.js';

export function makeForecast(startLocal, n, fn) {
  const fc = { time: [], pm10: [], pm2_5: [], dust: [], ozone: [], utcOffsetSeconds: 10800 };
  for (let i = 0; i < n; i++) {
    const v = { pm10: 30, pm2_5: 8, dust: 10, ozone: 60, ...fn(i) };
    fc.time.push(addHours(startLocal, i));
    for (const k of ['pm10', 'pm2_5', 'dust', 'ozone']) fc[k].push(v[k]);
  }
  return fc;
}

export function fakeStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m };
}
