// "Why this level?": turns the hour that decides the current level into numbers a person can check.
// Pure functions, no DOM and no network. The limits are the same scaled bands that risk.js uses.
import { BANDS, LEVELS } from './risk.js';

export const METRICS = {
  pm10: { label: 'الجسيمات PM10 (غبار وأتربة)' },
  pm2_5: { label: 'الجسيمات الدقيقة PM2.5' },
  ozone: { label: 'الأوزون' },
};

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

/** Short Arabic sentences for the "why" card. */
export function explainLines(ex) {
  if (!ex) return [];
  const m = METRICS[ex.metric].label;
  const lines = [`المؤشر الذي حدّد المستوى: ${m} = ${ex.value} µg/m³.`];
  lines.push(`حدود المستويات لحالتك (µg/m³): مناسب حتى ${ex.limits[0]}، متوسط حتى ${ex.limits[1]}، مرتفع حتى ${ex.limits[2]}، وفوق ذلك مرتفع جداً.`);
  if (ex.nextLevelAt !== null) lines.push(`المستوى الحالي «${LEVELS[ex.level].label}» ويتغيّر إذا تجاوزت القراءة ${ex.nextLevelAt}.`);
  lines.push(`مرجع الحدّ الأول: توصية منظمة الصحة العالمية 2021 (${ex.whoGuideline} µg/m³ لهذا المؤشر)، مخفَّضة بحسب حساسية حالتك.`);
  return lines;
}
