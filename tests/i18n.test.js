import test from 'node:test';
import assert from 'node:assert/strict';
import { t, normLang, DIR, STRINGS } from '../src/i18n.js';
import { dayLabel, fmtHour, weekday } from '../src/time.js';
import { advice, headline, causeName } from '../src/advice.js';
import { staleWarning } from '../src/freshness.js';
import { buildShareText } from '../src/share.js';
import { explainLines } from '../src/explain.js';
import { CITIES, placeName } from '../src/cities.js';
import { levelLabel, profileLabel, PROFILES, analyse } from '../src/risk.js';
import { makeForecast } from './helpers.js';

const ARABIC = /[\u0600-\u06FF]/;
const keysOf = (lang) => Object.keys(STRINGS[lang]).sort();

test('Arabic and English define exactly the same keys', () => {
  assert.deepEqual(keysOf('en'), keysOf('ar'));
  assert.ok(keysOf('en').length > 80);
});

test('English text never contains Arabic letters (except the language button that names the other language)', () => {
  for (const key of keysOf('en')) {
    if (key === 'switchLang') continue;
    const v = t('en', key, 3, 4, 5);
    const texts = Array.isArray(v) ? v : [v];
    for (const x of texts) assert.ok(!ARABIC.test(String(x)), `en.${key} contains Arabic: ${x}`);
  }
});

test('an unknown language falls back to Arabic, an unknown key returns the key', () => {
  assert.equal(normLang('fr'), 'ar');
  assert.equal(normLang('en'), 'en');
  assert.equal(t('fr', 'today'), 'اليوم');
  assert.equal(t('en', 'no.such.key'), 'no.such.key');
  assert.deepEqual(DIR, { ar: 'rtl', en: 'ltr' });
});

test('times and days are written in the chosen language', () => {
  assert.equal(fmtHour('2026-12-30T16:00', 'en'), '4 PM');
  assert.equal(fmtHour('2026-12-30T00:00', 'en'), '12 AM');
  assert.equal(fmtHour('2026-12-30T16:00'), '4 م');
  assert.equal(dayLabel('2026-12-31T10:00', '2026-12-30T08:00', 'en'), 'tomorrow');
  assert.equal(dayLabel('2026-12-30T10:00', '2026-12-30T08:00', 'en'), 'today');
  assert.equal(weekday('2027-01-02T10:00', 'en'), 'Saturday');
  assert.equal(weekday('2027-01-02T10:00'), 'السبت');
});

test('levels, profiles, causes, cities and headlines have English names', () => {
  assert.deepEqual([0, 1, 2, 3].map((l) => levelLabel(l, 'en')), ['Good', 'Moderate', 'High', 'Very high']);
  for (const k of Object.keys(PROFILES)) assert.ok(profileLabel(k, 'en') && !ARABIC.test(profileLabel(k, 'en')));
  assert.equal(profileLabel('asthma', 'ar'), PROFILES.asthma.label, 'Arabic labels are unchanged');
  assert.equal(causeName('dust', 'en'), 'Dust');
  assert.equal(headline(3, 'en'), 'The air is bad; avoid going out if you can');
  assert.equal(headline(null, 'en'), 'No data');
  for (const c of CITIES) assert.ok(c.nameEn && !ARABIC.test(placeName(c, 'en')), c.id);
  assert.equal(placeName({ id: 'gps', name: 'x' }, 'en'), 'My location');
  assert.equal(placeName(CITIES[0], 'ar'), CITIES[0].name);
});

test('advice has the same number of lines in both languages', () => {
  for (const level of [null, 0, 1, 2, 3]) for (const cond of ['none', 'allergy', 'asthma']) for (const cause of ['dust', 'ozone', 'particles']) {
    const ar = advice(level, cond, cause), en = advice(level, cond, cause, 'en');
    assert.equal(en.length, ar.length);
    for (const line of en) assert.ok(!ARABIC.test(line), line);
  }
});

test('stale warning and explanation are translated', () => {
  const T0 = Date.parse('2026-12-30T12:00:00Z');
  const at = (h) => new Date(T0 - h * 3600000).toISOString();
  assert.match(staleWarning('cache', at(6), T0, 'en'), /6 hours old/);
  assert.match(staleWarning('cache', at(72), T0, 'en'), /3 days old/);
  assert.match(staleWarning('cache', at(30), T0, 'en'), /more than a day old/);
  assert.match(staleWarning('cache', at(6), T0), /عمرها 6 ساعات/);
  const lines = explainLines({ metric: 'pm10', value: 120, level: 2, limits: [45, 75, 150], nextLevelAt: 150, whoGuideline: 45 }, 'en');
  assert.equal(lines.length, 4);
  assert.match(lines[0], /PM10 particles \(dust\) = 120/);
  assert.match(lines[2], /"High"/);
  for (const l of lines) assert.ok(!ARABIC.test(l), l);
});

test('the share message is written in English when asked', () => {
  const now = '2026-12-30T10:00';
  const fc = makeForecast('2026-12-30T00:00', 72, (i) => (i >= 38 && i <= 43 ? { pm10: 300, dust: 250 } : {}));
  const a = analyse(fc, { condition: 'asthma', sensitiveAge: false }, now);
  const text = buildShareText('Jeddah', a, now, 'cache', 'en');
  assert.match(text, /^Air in Jeddah right now: /);
  assert.match(text, /Dust alert, Very high: tomorrow from 2 PM to 8 PM\./);
  assert.match(text, /Best time to go out:/);
  assert.match(text, /last saved forecast/);
  assert.ok(!ARABIC.test(text), text);
  assert.match(buildShareText('جدة', a, now, 'live'), /الهواء في جدة الآن/, 'default stays Arabic');
});
