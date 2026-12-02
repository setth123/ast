// On/off settings remembered between visits. Pure apart from the storage object passed in.
// Stored as '1' / '0'; anything else (or no storage at all) gives the fallback.

export function loadFlag(key, fallback = true, storage = globalThis.localStorage) {
  try {
    const v = storage.getItem(key);
    if (v === '1') return true;
    if (v === '0') return false;
  } catch { /* no storage, or blocked */ }
  return fallback;
}

export function saveFlag(key, on, storage = globalThis.localStorage) {
  try { storage.setItem(key, on ? '1' : '0'); } catch { /* ignore */ }
}
