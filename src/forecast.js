// Open-Meteo Air Quality API client (free, no key); docs: open-meteo.com, Air Quality API page
// Every response is validated before use; anything unexpected becomes an Error so the UI can fall back.
export const HOURLY = ['pm10', 'pm2_5', 'dust', 'ozone'];
const ENDPOINT = 'https://air-quality-api.open-meteo.com/v1/air-quality';

export function buildUrl(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('bad-coordinates');
  const q = new URLSearchParams({
    latitude: lat.toFixed(2), longitude: lon.toFixed(2), hourly: HOURLY.join(','),
    forecast_days: '3', past_days: '1', timezone: 'auto',
  });
  return `${ENDPOINT}?${q}`;
}

const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

export function parseResponse(json) {
  const h = json && json.hourly;
  if (!h || !Array.isArray(h.time) || h.time.length === 0) throw new Error('bad-response');
  const out = { time: h.time.map(String), utcOffsetSeconds: Number.isFinite(json.utc_offset_seconds) ? json.utc_offset_seconds : 0 };
  for (const key of HOURLY) {
    if (!Array.isArray(h[key]) || h[key].length !== h.time.length) throw new Error('bad-response');
    out[key] = h[key].map(numOrNull);
  }
  if (!out.time.every((t) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t))) throw new Error('bad-response');
  return out;
}

export async function fetchForecast(lat, lon, fetchImpl = fetch, timeoutMs = 10000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(buildUrl(lat, lon), { signal: ctl.signal });
    if (!res.ok) throw new Error(`http-${res.status}`);
    return parseResponse(await res.json());
  } finally {
    clearTimeout(timer);
  }
}
