// Builds a short Arabic message a person can send to family ("dust tomorrow, keep mum's inhaler ready").
// Pure function: no DOM, no network. The result is plain text, so it is safe to put in any chat app.
import { levelLabel } from './risk.js';
import { causeName } from './advice.js';
import { t } from './i18n.js';
import { dayLabel, fmtHour } from './time.js';

/**
 * @param {string} placeName   city name shown to the user
 * @param {object} analysis    result of analyse() (must not be empty)
 * @param {string} nowLocal    "YYYY-MM-DDTHH:MM" in the forecast's time zone
 * @param {'live'|'cache'|'demo'} source  where the forecast came from
 * @param {'ar'|'en'} lang     language of the message
 */
export function buildShareText(placeName, analysis, nowLocal, source = 'live', lang = 'ar') {
  if (!analysis || analysis.empty || !analysis.current) return '';
  const when = (a) => t(lang, 'range', dayLabel(a.start, nowLocal, lang), fmtHour(a.start, lang), fmtHour(a.end, lang));
  const lines = [];
  if (source === 'demo') lines.push(t(lang, 'share.demo'));
  lines.push(t(lang, 'share.now', placeName, levelLabel(analysis.current.level, lang)));
  const worst = analysis.alerts.reduce((m, a) => (!m || a.peakLevel > m.peakLevel ? a : m), null);
  if (worst) lines.push(t(lang, 'share.alert', causeName(worst.cause, lang), levelLabel(worst.peakLevel, lang), when(worst)));
  else lines.push(t(lang, 'share.none'));
  if (analysis.best && !analysis.best.allBad) lines.push(t(lang, 'share.best', when(analysis.best)));
  if (source === 'cache') lines.push(t(lang, 'share.cache'));
  lines.push(t(lang, 'share.foot'));
  return lines.join('\n');
}
