// Time helpers for Open-Meteo local timestamps like "2026-12-30T14:00" (no timezone suffix).
// They are plain strings in the location's own time, so they sort correctly as text.
const pad = (n) => String(n).padStart(2, '0');
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function parseLocal(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(t));
  if (!m) throw new Error(`bad local time: ${t}`);
  return { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5] };
}

export function addHours(t, n) {
  const p = parseLocal(t);
  const d = new Date(Date.UTC(p.y, p.mo - 1, p.d, p.h + n, p.mi));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function hourOf(t) { return parseLocal(t).h; }

/** Whole days from date a to date b (both local strings). */
export function dayDiff(a, b) {
  const pa = parseLocal(a), pb = parseLocal(b);
  return Math.round((Date.UTC(pb.y, pb.mo - 1, pb.d) - Date.UTC(pa.y, pa.mo - 1, pa.d)) / 86400000);
}

export function weekday(t) {
  const p = parseLocal(t);
  return DAYS[new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay()];
}

/** "4 م", "12 ص", "12 م" */
export function fmtHour(t) {
  const h = parseLocal(t).h;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${h < 12 ? 'ص' : 'م'}`;
}

/** "اليوم" / "غداً" / weekday name, relative to `now`. */
export function dayLabel(t, now) {
  const n = dayDiff(now, t);
  if (n === 0) return 'اليوم';
  if (n === 1) return 'غداً';
  return weekday(t);
}

/** The location's current local time as "YYYY-MM-DDTHH:MM", from a UTC instant and an offset in seconds. */
export function localNow(utcMs, offsetSeconds) {
  return new Date(utcMs + offsetSeconds * 1000).toISOString().slice(0, 16);
}
