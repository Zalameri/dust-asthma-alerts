// Browser smoke test at phone width (360 px). Run: npm run e2e  (needs `npx playwright install chromium` once).
// The Open-Meteo request is answered by this test (no network needed); the data is made up, shaped like the real API.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from '../scripts/serve.mjs';
import { addHours, localNow } from '../src/time.js';

const root = join(fileURLToPath(import.meta.url), '..', '..');
const shots = process.env.SCREENSHOTS_DIR;
if (shots) mkdirSync(shots, { recursive: true });

function apiBody() {
  const start = `${localNow(Date.now(), 10800).slice(0, 10)}T00:00`;
  const h = { time: [], pm10: [], pm2_5: [], dust: [], ozone: [] };
  for (let i = 0; i < 96; i++) {
    const storm = i >= 62 && i <= 67; // tomorrow 14:00-19:00 (the series starts 24 h before today)
    h.time.push(addHours(addHours(start, -24), i));
    h.pm10.push(storm ? 280 : 38); h.pm2_5.push(storm ? 70 : 9); h.dust.push(storm ? 240 : 12); h.ozone.push(60);
  }
  return JSON.stringify({ utc_offset_seconds: 10800, hourly: h });
}

const server = createServer(root);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] } : {});
const errors = [];
const watch = (page) => {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
};
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const API = '**/air-quality-api.open-meteo.com/**';

try {
  // 1) Live (mocked) data: calm now, dust storm tomorrow.
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
  const page = await context.newPage();
  watch(page);
  let apiCalls = 0, lastUrl = '';
  await page.route(API, (route) => { apiCalls++; lastUrl = route.request().url(); route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: apiBody() }); });
  await page.goto(url);
  await page.locator('#level').waitFor();
  assert.equal(await page.locator('#level').innerText(), 'مناسب');
  assert.ok(await page.getByText('بيانات Open-Meteo').isVisible(), 'live badge');
  assert.match(lastUrl, /latitude=21\.54/, 'Jeddah is the default city');
  const alert = page.locator('[data-alert]').first();
  assert.match(await alert.innerText(), /غبار.*مرتفع جداً/s, 'the dust storm is announced');
  assert.match(await alert.innerText(), /غداً من 2 م إلى 8 م/, 'with its hours');
  assert.ok(await page.locator('#best').isVisible(), 'best time card');
  assert.ok(await page.locator('svg.chart rect').count() === 48, '48 bars in the chart');
  assert.ok(await noSideScroll(page), 'no sideways scroll at 360px');
  if (shots) await page.screenshot({ path: join(shots, 'phone-today.png') });
  // Share button: the share sheet is replaced by a stub that records what the app would send.
  await page.evaluate(() => { navigator.share = async (d) => { window.__shared = d; }; });
  await page.locator('#share').click();
  const shared = await page.evaluate(() => window.__shared);
  assert.match(shared.text, /الهواء في جدة الآن: مناسب/, 'share text names the city and level');
  assert.match(shared.text, /غداً من 2 م إلى 8 م/, 'share text has the dust hours');
  assert.ok(await noSideScroll(page), 'still no sideways scroll after sharing');
  // "Why this level?" opens and shows a real number with the limits.
  await page.getByText('لماذا هذا المستوى؟').click();
  assert.match(await page.locator('#why').innerText(), /µg\/m³/, 'the why card shows units');
  assert.match(await page.locator('#why').innerText(), /منظمة الصحة العالمية/, 'and names its reference');
  assert.ok(await noSideScroll(page), 'no sideways scroll with the why card open');

  // 2) City switch asks for the new coordinates; profile is saved and survives a reload.
  await page.selectOption('#city', 'riyadh');
  await page.waitForFunction(() => document.querySelector('.source'));
  assert.match(lastUrl, /latitude=24\.71/);
  assert.ok(await page.getByLabel('ربو (أعراض متكررة)').isVisible(), 'settings are open on the first visit');
  await page.getByLabel('ربو (أعراض متكررة)').check();
  assert.ok(await page.getByLabel('ربو (أعراض متكررة)').isVisible(), 'the panel stays open after a choice');
  await page.reload();
  assert.equal(await page.locator('#city').inputValue(), 'riyadh', 'city is remembered');
  await page.getByText('حالتي الصحية والتنبيهات').click(); // closed on later visits
  assert.ok(await page.getByLabel('ربو (أعراض متكررة)').isChecked(), 'profile is remembered');
  assert.ok(await page.getByText('المعامل الحالي 0.65').isVisible());
  await page.getByText('حالتي الصحية والتنبيهات').click();
  if (shots) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: join(shots, 'phone-asthma.png'), fullPage: true }); }

  // 2b) English: the language button switches text and direction, and the choice survives a reload.
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');
  await page.locator('#lang').click();
  assert.equal(await page.locator('html').getAttribute('dir'), 'ltr');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('#level').innerText(), 'Moderate');
  assert.match(await page.locator('[data-alert]').first().innerText(), /Dust.*Very high/s);
  assert.match(await page.locator('[data-alert]').first().innerText(), /tomorrow from 2 PM to 8 PM/);
  assert.equal(await page.locator('#city option:checked').innerText(), 'Riyadh');
  assert.ok(await page.getByText('Best time to go out').isVisible());
  assert.ok(await noSideScroll(page), 'no sideways scroll in English at 360px');
  // Time runs left to right in English: the first bar (now) sits left of the last one.
  const xs = await page.locator('svg.chart rect').evaluateAll((r) => r.map((e) => +e.getAttribute('x')));
  assert.ok(xs[0] < xs[47], 'chart starts on the left in English');
  if (shots) await page.screenshot({ path: join(shots, 'phone-english.png') });
  await page.reload();
  await page.locator('#level').waitFor();
  assert.equal(await page.locator('#level').innerText(), 'Moderate', 'English is remembered');
  assert.equal(await page.title(), 'Dust & Asthma Alerts');
  await page.locator('#lang').click();
  assert.equal(await page.locator('#level').innerText(), 'متوسط', 'and the button switches back');
  assert.equal(await page.locator('html').getAttribute('dir'), 'rtl');

  // 3) Offline: the shell opens from the service worker and the last forecast comes from the device.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the service worker
  await context.setOffline(true);
  await page.unroute(API);
  await page.reload();
  await page.locator('#level').waitFor();
  assert.ok(await page.getByText('من الذاكرة (بدون إنترنت)').isVisible(), 'cached forecast badge');
  assert.ok(await page.locator('[data-alert]').count() >= 1, 'cached alerts still shown');
  if (shots) await page.screenshot({ path: join(shots, 'phone-offline.png') });
  assert.equal(await page.locator('#stale').count(), 0, 'a just-saved forecast is not called stale');
  // The same saved forecast, pretended to be 30 hours old, must carry a visible warning.
  await page.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('daa.cache'));
    c.fetchedAt = new Date(Date.now() - 30 * 3600000).toISOString();
    localStorage.setItem('daa.cache', JSON.stringify(c));
  });
  await page.reload();
  await page.locator('#level').waitFor();
  assert.match(await page.locator('#stale').innerText(), /أكثر من يوم/, 'old saved forecast is flagged');
  await context.close();

  // 4) No network and nothing cached: clearly labelled demo data, never an empty screen.
  const fresh = await browser.newContext({ viewport: { width: 360, height: 740 } });
  const p2 = await fresh.newPage();
  watch(p2);
  await p2.route(API, (route) => route.abort());
  await p2.goto(url);
  await p2.locator('#level').waitFor();
  assert.ok(await p2.getByText('بيانات تجريبية وليست حقيقية').isVisible(), 'demo badge');
  assert.ok(await p2.getByText('تعرض الصفحة بيانات تجريبية مؤقتاً').isVisible());
  assert.ok(await p2.locator('[data-alert]').count() >= 1, 'demo storm alert');
  if (shots) await p2.screenshot({ path: join(shots, 'phone-demo.png') });

  // 5) Hostile saved data cannot break or inject into the page.
  await p2.evaluate(() => { localStorage.setItem('daa.profile', '{"condition":"<img src=x onerror=alert(1)>"}'); localStorage.setItem('daa.place', '{"id":"<b>x</b>"}'); });
  await p2.reload();
  await p2.locator('#level').waitFor();
  assert.equal(await p2.locator('main img, main b').count(), 0, 'no injected elements');
  await fresh.close();

  assert.deepEqual(errors, [], `browser errors: ${errors.join(' | ')}`);
  console.log(`e2e ok (API requests answered by the test: ${apiCalls})`);
} finally {
  await browser.close();
  server.close();
}
