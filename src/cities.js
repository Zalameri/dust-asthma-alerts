import { t } from './i18n.js';
// Approximate city-centre coordinates (degrees, rounded). Used only to ask Open-Meteo for the forecast.
export const CITIES = [
  { id: 'jeddah', name: 'جدة', nameEn: 'Jeddah', lat: 21.54, lon: 39.17 },
  { id: 'riyadh', name: 'الرياض', nameEn: 'Riyadh', lat: 24.71, lon: 46.68 },
  { id: 'makkah', name: 'مكة المكرمة', nameEn: 'Makkah', lat: 21.39, lon: 39.86 },
  { id: 'madinah', name: 'المدينة المنورة', nameEn: 'Madinah', lat: 24.47, lon: 39.61 },
  { id: 'dammam', name: 'الدمام', nameEn: 'Dammam', lat: 26.43, lon: 50.1 },
  { id: 'khobar', name: 'الخبر', nameEn: 'Khobar', lat: 26.28, lon: 50.21 },
  { id: 'hofuf', name: 'الهفوف', nameEn: 'Hofuf', lat: 25.38, lon: 49.59 },
  { id: 'jubail', name: 'الجبيل', nameEn: 'Jubail', lat: 27.0, lon: 49.66 },
  { id: 'taif', name: 'الطائف', nameEn: 'Taif', lat: 21.27, lon: 40.42 },
  { id: 'abha', name: 'أبها', nameEn: 'Abha', lat: 18.22, lon: 42.51 },
  { id: 'jazan', name: 'جازان', nameEn: 'Jazan', lat: 16.89, lon: 42.55 },
  { id: 'najran', name: 'نجران', nameEn: 'Najran', lat: 17.49, lon: 44.13 },
  { id: 'tabuk', name: 'تبوك', nameEn: 'Tabuk', lat: 28.38, lon: 36.57 },
  { id: 'hail', name: 'حائل', nameEn: 'Hail', lat: 27.52, lon: 41.7 },
  { id: 'buraidah', name: 'بريدة', nameEn: 'Buraidah', lat: 26.33, lon: 43.97 },
  { id: 'yanbu', name: 'ينبع', nameEn: 'Yanbu', lat: 24.09, lon: 38.06 },
];

export function cityById(id) { return CITIES.find((c) => c.id === id) || CITIES[0]; }

/** City name in the chosen language. A place from the GPS button has no fixed name, so it gets the translated "My location". */
export function placeName(place, lang = 'ar') {
  if (place.id === 'gps') return t(lang, 'myLocation');
  return lang === 'en' && place.nameEn ? place.nameEn : place.name;
}
