// "Why this level?": turns the hour that decides the current level into numbers a person can check.
// Pure functions, no DOM and no network. The limits are the same scaled bands that risk.js uses.
import { BANDS, levelLabel } from './risk.js';
import { t } from './i18n.js';

export const METRICS = { pm10: {}, pm2_5: {}, ozone: {} }; // names come from i18n ('metric.<key>')

const round = (n) => Math.round(n * 10) / 10;

/**
 * @param {{level:number|null, driver:string|null, values:object}} hour  one entry of analyse().hours
 * @param {number} factor  sensitivity factor of the person (analyse().factor)
 * @returns {null | {metric:string, value:number, level:number, limits:number[], upTo:number|null, nextLevelAt:number|null, whoGuideline:number}}
 */
export function explainHour(hour, factor = 1) {
  if (!hour || hour.level === null || !hour.driver || !BANDS[hour.driver]) return null;
  const value = hour.values[hour.driver];
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const limits = BANDS[hour.driver].map((x) => round(x * factor)); // top of levels 0, 1, 2
  return {
    metric: hour.driver,
    value: round(value),
    level: hour.level,
    limits,
    upTo: hour.level < 3 ? limits[hour.level] : null,
    nextLevelAt: hour.level < 3 ? limits[hour.level] : null,
    whoGuideline: BANDS[hour.driver][0],
  };
}

/** Short sentences for the "why" card, in the chosen language. */
export function explainLines(ex, lang = 'ar') {
  if (!ex) return [];
  const lines = [t(lang, 'why.metric', t(lang, `metric.${ex.metric}`), ex.value)];
  lines.push(t(lang, 'why.limits', ex.limits));
  if (ex.nextLevelAt !== null) lines.push(t(lang, 'why.next', levelLabel(ex.level, lang), ex.nextLevelAt));
  lines.push(t(lang, 'why.who', ex.whoGuideline));
  return lines;
}
