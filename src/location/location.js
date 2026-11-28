// Observer location: validation, formatting, persistence, and GPS lookup.
// Latitude is positive North, longitude positive East.

const KEY = 'location';

export const DEFAULT_LOCATION = { lat: 21.03, lon: 105.85 }; // Hanoi

export function validateLatLon(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

export function formatLocation(lat, lon) {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
}

// Saved location is {lat, lon, source}, source = 'gps' | 'manual'; null if none/invalid.
export function loadSavedLocation(storage = globalThis.localStorage) {
  try {
    const v = JSON.parse(storage.getItem(KEY));
    if (v && validateLatLon(v.lat, v.lon) && (v.source === 'gps' || v.source === 'manual')) return v;
  } catch { /* missing storage or bad JSON */ }
  return null;
}

export function saveLocation(lat, lon, source, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify({ lat, lon, source })); } catch { /* ignore */ }
}

// Resolves {lat, lon}; rejects with an Error whose message is one of
// 'unsupported' | 'denied' | 'unavailable' | 'timeout'.
export function getGpsPosition(geo = globalThis.navigator && globalThis.navigator.geolocation) {
  return new Promise((resolve, reject) => {
    if (!geo) return reject(new Error('unsupported'));
    geo.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (e) => reject(new Error(e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable')),
      // Accuracy barely matters here: 0.1 deg of position moves the sky ~0.1 deg.
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
    );
  });
}
