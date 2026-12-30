// Everything stays on the device (localStorage). Reads are validated, so a corrupted value never breaks the app.
import { normaliseProfile } from './risk.js';
import { CITIES } from './cities.js';

const K = { profile: 'daa.profile', place: 'daa.place', cache: 'daa.cache', notified: 'daa.notified' };

function read(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}
function write(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked: the app still works */ }
}

export const loadProfile = (s) => normaliseProfile(read(s, K.profile));
export const saveProfile = (s, p) => write(s, K.profile, normaliseProfile(p));

/** A saved place is a known city id or a rounded GPS position. */
export function loadPlace(s) {
  const p = read(s, K.place);
  if (p && p.id === 'gps' && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180) {
    return { id: 'gps', name: 'موقعي', lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100 };
  }
  return (p && CITIES.find((c) => c.id === p.id)) || CITIES[0];
}
export const savePlace = (s, place) => write(s, K.place, { id: place.id, lat: place.lat, lon: place.lon });

export const saveCache = (s, place, forecast, fetchedAt) => write(s, K.cache, { placeId: place.id, lat: place.lat, lon: place.lon, forecast, fetchedAt });
export function loadCache(s, place) {
  const c = read(s, K.cache);
  if (!c || !c.forecast || c.placeId !== place.id || c.lat !== place.lat || c.lon !== place.lon) return null;
  return Array.isArray(c.forecast.time) ? c : null;
}

export const loadNotified = (s) => (Array.isArray(read(s, K.notified)) ? read(s, K.notified).filter((x) => typeof x === 'string') : []);
export const saveNotified = (s, list) => write(s, K.notified, list.slice(-30));
