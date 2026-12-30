// Demo forecast: a made-up dust-storm scenario so the app can be tried offline. It is NOT real data and the UI says so.
import { addHours } from './time.js';

const wobble = (i) => Math.sin(i * 12.9898) * 0.5 + Math.sin(i * 4.1414) * 0.5; // deterministic -1..1

export function demoForecast(nowLocal) {
  const start = `${nowLocal.slice(0, 10)}T00:00`;
  const time = [], pm10 = [], pm2_5 = [], dust = [], ozone = [];
  for (let i = 0; i < 72; i++) {
    const t = addHours(start, i);
    const hour = i % 24;
    const storm = 330 * Math.exp(-(((i - 39) / 3.5) ** 2)); // peaks at 15:00 on the next day
    const base = 34 + 6 * wobble(i);
    const p10 = Math.max(5, base + storm);
    time.push(t);
    pm10.push(Math.round(p10 * 10) / 10);
    pm2_5.push(Math.round(p10 * 0.28 * 10) / 10);
    dust.push(Math.round(p10 * (storm > 20 ? 0.85 : 0.4) * 10) / 10);
    ozone.push(Math.round((62 + 38 * Math.max(0, Math.cos(((hour - 15) / 24) * 2 * Math.PI))) * 10) / 10);
  }
  return { time, pm10, pm2_5, dust, ozone, utcOffsetSeconds: 10800 };
}
