// Approximate city-centre coordinates (degrees, rounded). Used only to ask Open-Meteo for the forecast.
export const CITIES = [
  { id: 'jeddah', name: 'جدة', lat: 21.54, lon: 39.17 },
  { id: 'riyadh', name: 'الرياض', lat: 24.71, lon: 46.68 },
  { id: 'makkah', name: 'مكة المكرمة', lat: 21.39, lon: 39.86 },
  { id: 'madinah', name: 'المدينة المنورة', lat: 24.47, lon: 39.61 },
  { id: 'dammam', name: 'الدمام', lat: 26.43, lon: 50.1 },
  { id: 'khobar', name: 'الخبر', lat: 26.28, lon: 50.21 },
  { id: 'hofuf', name: 'الهفوف', lat: 25.38, lon: 49.59 },
  { id: 'jubail', name: 'الجبيل', lat: 27.0, lon: 49.66 },
  { id: 'taif', name: 'الطائف', lat: 21.27, lon: 40.42 },
  { id: 'abha', name: 'أبها', lat: 18.22, lon: 42.51 },
  { id: 'jazan', name: 'جازان', lat: 16.89, lon: 42.55 },
  { id: 'najran', name: 'نجران', lat: 17.49, lon: 44.13 },
  { id: 'tabuk', name: 'تبوك', lat: 28.38, lon: 36.57 },
  { id: 'hail', name: 'حائل', lat: 27.52, lon: 41.7 },
  { id: 'buraidah', name: 'بريدة', lat: 26.33, lon: 43.97 },
  { id: 'yanbu', name: 'ينبع', lat: 24.09, lon: 38.06 },
];

export function cityById(id) { return CITIES.find((c) => c.id === id) || CITIES[0]; }
