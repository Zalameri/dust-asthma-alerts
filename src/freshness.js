// How old is the forecast the person is looking at? A dust forecast from yesterday must not look like today's.
export const STALE_AFTER_HOURS = 6;

/** Whole hours between `fetchedAt` (ISO string) and `nowMs`; null when the date is missing or invalid. */
export function ageHours(fetchedAt, nowMs) {
  if (typeof fetchedAt !== 'string') return null;
  const t = Date.parse(fetchedAt);
  if (!Number.isFinite(t) || !Number.isFinite(nowMs)) return null;
  return Math.max(0, Math.floor((nowMs - t) / 3600000));
}

function agePhrase(hours) {
  if (hours >= 48) return `${Math.floor(hours / 24)} أيام`;
  if (hours >= 24) return 'أكثر من يوم';
  if (hours === 2) return 'ساعتين';
  if (hours >= 3 && hours <= 10) return `${hours} ساعات`;
  return `${hours} ساعة`;
}

/** Warning text for saved ("from memory") forecasts older than STALE_AFTER_HOURS; null otherwise or for live/demo data. */
export function staleWarning(source, fetchedAt, nowMs) {
  if (source !== 'cache') return null;
  const h = ageHours(fetchedAt, nowMs);
  if (h === null || h < STALE_AFTER_HOURS) return null;
  return `هذه التوقعات عمرها ${agePhrase(h)} وقد تكون تغيّرت. اتصل بالإنترنت ثم اضغط «تحديث» قبل أن تعتمد عليها.`;
}
