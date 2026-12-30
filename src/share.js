// Builds a short Arabic message a person can send to family ("dust tomorrow, keep mum's inhaler ready").
// Pure function: no DOM, no network. The result is plain text, so it is safe to put in any chat app.
import { LEVELS } from './risk.js';
import { CAUSES } from './advice.js';
import { dayLabel, fmtHour } from './time.js';

/**
 * @param {string} placeName   city name shown to the user
 * @param {object} analysis    result of analyse() (must not be empty)
 * @param {string} nowLocal    "YYYY-MM-DDTHH:MM" in the forecast's time zone
 * @param {'live'|'cache'|'demo'} source  where the forecast came from
 */
export function buildShareText(placeName, analysis, nowLocal, source = 'live') {
  if (!analysis || analysis.empty || !analysis.current) return '';
  const lines = [];
  if (source === 'demo') lines.push('⚠️ بيانات تجريبية وليست حقيقية.');
  lines.push(`الهواء في ${placeName} الآن: ${LEVELS[analysis.current.level].label}.`);
  const worst = analysis.alerts.reduce((m, a) => (!m || a.peakLevel > m.peakLevel ? a : m), null);
  if (worst) {
    lines.push(`تنبيه ${CAUSES[worst.cause]} ${LEVELS[worst.peakLevel].label}: ${dayLabel(worst.start, nowLocal)} من ${fmtHour(worst.start)} إلى ${fmtHour(worst.end)}.`);
  } else {
    lines.push('لا توجد فترات غبار مرتفعة في الـ 48 ساعة القادمة.');
  }
  if (analysis.best && !analysis.best.allBad) {
    lines.push(`أفضل وقت للخروج: ${dayLabel(analysis.best.start, nowLocal)} من ${fmtHour(analysis.best.start)} إلى ${fmtHour(analysis.best.end)}.`);
  }
  if (source === 'cache') lines.push('(من آخر توقع محفوظ، قد لا يكون محدّثاً.)');
  lines.push('تقدير مبسّط من Open-Meteo وليس نصيحة طبية.');
  return lines.join('\n');
}
