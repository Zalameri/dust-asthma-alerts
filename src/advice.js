// Short, general advice per level. Not medical advice: the page always says to follow the doctor's own asthma plan.
import { t } from './i18n.js';

export const CAUSES = { dust: 'غبار', particles: 'جسيمات عالقة في الهواء', ozone: 'الأوزون' };
export const causeName = (cause, lang = 'ar') => t(lang, `cause.${cause}`);

export function advice(level, condition = 'none', cause = 'particles', lang = 'ar') {
  const asthma = condition === 'asthma' || condition === 'asthma-poor';
  const T = (k) => t(lang, k);
  const out = [];
  if (level === null || level === undefined) return [T('adv.nodata')];
  if (level === 0) {
    out.push(T('adv.good'));
    if (asthma) out.push(T('adv.inhaler'));
    return out;
  }
  if (level === 1) {
    out.push(T('adv.mod'));
    if (asthma) out.push(T('adv.inhalerCheck'));
    return out;
  }
  out.push(T('adv.limit'));
  out.push(T('adv.windows'));
  if (cause === 'dust') out.push(T('adv.mask'));
  if (cause === 'ozone') out.push(T('adv.ozone'));
  if (asthma) out.push(T('adv.plan'));
  else if (condition === 'allergy') out.push(T('adv.wash'));
  if (level === 3) out.push(T('adv.symptoms'));
  return out;
}

export function headline(level, lang = 'ar') {
  return t(lang, level === 0 || level === 1 || level === 2 || level === 3 ? `head.${level}` : 'head.none');
}
