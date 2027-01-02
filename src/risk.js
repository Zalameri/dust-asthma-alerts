// Risk model: turns hourly air-quality values into a personal level 0..3.
//
// The thresholds are a simple, documented heuristic anchored on the WHO 2021 air-quality guideline values
// (PM10 45, PM2.5 15 and ozone 100 µg/m³) and their interim targets. They are NOT an official air-quality index and
// NOT medical advice. Hourly forecast values are compared with limits that WHO defines for 24-hour averages, which
// is a deliberate simplification: it makes the app warn a little early rather than late.
import { addHours } from './time.js';
import { t } from './i18n.js';

export const LEVELS = [
  { id: 0, key: 'good', label: 'مناسب' },
  { id: 1, key: 'moderate', label: 'متوسط' },
  { id: 2, key: 'high', label: 'مرتفع' },
  { id: 3, key: 'very-high', label: 'مرتفع جداً' },
];

export const levelLabel = (id, lang = 'ar') => t(lang, `level.${id}`);

// Upper limit (µg/m³) of level 0, 1 and 2; anything above the last one is level 3.
export const BANDS = {
  pm10: [45, 75, 150],
  pm2_5: [15, 37.5, 75],
  ozone: [100, 160, 240],
};

// A smaller factor means the person is more sensitive, so every limit above is scaled down and alerts come earlier.
export const PROFILES = {
  none: { label: 'بدون حساسية معروفة', factor: 1 },
  allergy: { label: 'حساسية أنف أو صدر', factor: 0.9 },
  asthma: { label: 'ربو (متحكَّم به)', factor: 0.8 },
  'asthma-poor': { label: 'ربو (أعراض متكررة)', factor: 0.65 },
};
export const profileLabel = (key, lang = 'ar') => t(lang, `profile.${key}`);
export const SENSITIVE_AGE_FACTOR = 0.9; // children and older adults

export function normaliseProfile(p) {
  const condition = p && Object.hasOwn(PROFILES, p.condition) ? p.condition : 'none';
  return { condition, sensitiveAge: Boolean(p && p.sensitiveAge) };
}

export function factorFor(profile) {
  const p = normaliseProfile(profile);
  return PROFILES[p.condition].factor * (p.sensitiveAge ? SENSITIVE_AGE_FACTOR : 1);
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

export function levelOf(metric, value, factor = 1) {
  if (!isNum(value) || !BANDS[metric]) return null;
  const [a, b, c] = BANDS[metric].map((x) => x * factor);
  return value <= a ? 0 : value <= b ? 1 : value <= c ? 2 : 3;
}

/** One hour: the worst of PM10, PM2.5 and ozone decides the level; `cause` says what to blame. */
export function assessHour(values, factor = 1) {
  let best = null;
  for (const metric of ['pm10', 'pm2_5', 'ozone']) {
    const level = levelOf(metric, values[metric], factor);
    if (level === null) continue;
    const score = values[metric] / (BANDS[metric][0] * factor);
    if (!best || level > best.level || (level === best.level && score > best.score)) best = { metric, level, score };
  }
  if (!best) return { level: null, driver: null, cause: null, score: 0 };
  let cause = 'particles';
  if (best.metric === 'ozone') cause = 'ozone';
  else if (isNum(values.dust) && isNum(values.pm10) && values.pm10 > 0 && values.dust / values.pm10 >= 0.5) cause = 'dust';
  return { level: best.level, driver: best.metric, cause, score: best.score };
}

const isDaytime = (h) => h >= 6 && h < 22;

/**
 * Full analysis of a forecast for one person.
 * `fc` = { time: [...], pm10: [...], pm2_5: [...], ozone: [...], dust: [...] } (local times), `nowLocal` = "YYYY-MM-DDTHH:MM".
 */
export function analyse(fc, profile, nowLocal) {
  const factor = factorFor(profile);
  const nowHour = `${nowLocal.slice(0, 13)}:00`;
  const all = fc.time.map((time, i) => {
    const values = { pm10: fc.pm10[i], pm2_5: fc.pm2_5[i], ozone: fc.ozone[i], dust: fc.dust[i] };
    return { time, values, ...assessHour(values, factor) };
  });
  const from = all.findIndex((h) => h.time >= nowHour);
  if (from < 0) return { empty: true, hours: [], alerts: [], current: null, peak: null, best: null, factor };
  const hours = all.slice(from, from + 48);
  const known = hours.filter((h) => h.level !== null);
  if (!known.length) return { empty: true, hours, alerts: [], current: null, peak: null, best: null, factor };

  const current = known[0];

  // Highest level in the next 24 hours (earliest hour wins a tie).
  let peak = null;
  for (const h of hours.slice(0, 24)) if (h.level !== null && (!peak || h.level > peak.level)) peak = h;

  // Episodes of level >= 2; two bad hours with a single better hour between them are one episode.
  const alerts = [];
  hours.forEach((h, i) => {
    if (h.level === null || h.level < 2) return;
    const last = alerts[alerts.length - 1];
    if (last && i - last.lastIndex <= 2) {
      last.lastIndex = i;
      last.end = addHours(h.time, 1);
      if (h.level > last.peakLevel || (h.level === last.peakLevel && h.score > last.peakScore)) { last.peakLevel = h.level; last.peakScore = h.score; last.peakTime = h.time; last.cause = h.cause; }
    } else {
      alerts.push({ start: h.time, end: addHours(h.time, 1), startIndex: i, lastIndex: i, peakLevel: h.level, peakScore: h.score, peakTime: h.time, cause: h.cause });
    }
  });
  alerts.forEach((a) => {
    a.startsIn = a.startIndex; a.ongoing = a.startIndex === 0;
    a.endsIn = a.lastIndex + 1; // hours from now until the last bad hour is over
    a.openEnded = a.lastIndex === hours.length - 1; // still bad in the last hour we know: the real end is unknown
  });

  // Best outdoor window: the longest run of daytime hours at the lowest level in the next 24 hours.
  const day = hours.slice(0, 24).map((h, i) => ({ ...h, i })).filter((h) => h.level !== null && isDaytime(+h.time.slice(11, 13)));
  let best = null;
  if (day.length) {
    const min = Math.min(...day.map((h) => h.level));
    let run = [];
    const runs = [];
    for (const h of day) {
      if (h.level === min && (!run.length || h.i === run[run.length - 1].i + 1)) run.push(h);
      else { if (run.length) runs.push(run); run = h.level === min ? [h] : []; }
    }
    if (run.length) runs.push(run);
    const longest = runs.reduce((a, r) => (!a || r.length > a.length ? r : a), null);
    best = { start: longest[0].time, end: addHours(longest[longest.length - 1].time, 1), level: min, hours: longest.length, allBad: min >= 2 };
  }

  return { empty: false, hours, current, peak, alerts, best, factor };
}

/** Alerts worth a notification: level >= 2 starting within 24 hours that were not notified before. */
export function pendingNotifications(alerts, notifiedKeys) {
  const seen = new Set(notifiedKeys);
  return alerts.filter((a) => a.startsIn <= 24 && !seen.has(a.start));
}
