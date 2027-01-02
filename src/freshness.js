import { t } from './i18n.js';
// How old is the forecast the person is looking at? A dust forecast from yesterday must not look like today's.
export const STALE_AFTER_HOURS = 6;

/** Whole hours between `fetchedAt` (ISO string) and `nowMs`; null when the date is missing or invalid. */
export function ageHours(fetchedAt, nowMs) {
  if (typeof fetchedAt !== 'string') return null;
  const t = Date.parse(fetchedAt);
  if (!Number.isFinite(t) || !Number.isFinite(nowMs)) return null;
  return Math.max(0, Math.floor((nowMs - t) / 3600000));
}

function agePhrase(hours, lang) {
  if (hours >= 48) return t(lang, 'age.days', Math.floor(hours / 24));
  if (hours >= 24) return t(lang, 'age.dayPlus');
  if (lang === 'ar') {
    if (hours === 2) return t(lang, 'age.two');
    if (hours >= 3 && hours <= 10) return t(lang, 'age.few', hours);
  }
  return t(lang, 'age.many', hours);
}

/** Warning text for saved ("from memory") forecasts older than STALE_AFTER_HOURS; null otherwise or for live/demo data. */
export function staleWarning(source, fetchedAt, nowMs, lang = 'ar') {
  if (source !== 'cache') return null;
  const h = ageHours(fetchedAt, nowMs);
  if (h === null || h < STALE_AFTER_HOURS) return null;
  return t(lang, 'stale', agePhrase(h, lang));
}
