import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLatLon,
  formatLocation,
  loadSavedLocation,
  saveLocation,
  getGpsPosition,
  DEFAULT_LOCATION,
} from '../src/location/location.js';

const fakeStorage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};

test('validateLatLon: accepts valid ranges including the limits', () => {
  assert.ok(validateLatLon(21.03, 105.85));
  assert.ok(validateLatLon(90, 180));
  assert.ok(validateLatLon(-90, -180));
  assert.ok(validateLatLon(0, 0));
});

test('validateLatLon: rejects out-of-range, NaN, and non-numbers', () => {
  assert.ok(!validateLatLon(90.01, 0));
  assert.ok(!validateLatLon(0, -180.5));
  assert.ok(!validateLatLon(NaN, 0));
  assert.ok(!validateLatLon(0, Infinity));
  assert.ok(!validateLatLon('21', '105'));
  assert.ok(!validateLatLon(undefined, undefined));
});

test('formatLocation: hemispheres and rounding', () => {
  assert.equal(formatLocation(21.03, 105.85), '21.03°N 105.85°E');
  assert.equal(formatLocation(-33.8688, 151.2093), '33.87°S 151.21°E');
  assert.equal(formatLocation(51.5, -0.1278), '51.50°N 0.13°W');
  assert.equal(formatLocation(0, 0), '0.00°N 0.00°E');
});

test('save then load round-trips both sources', () => {
  const s = fakeStorage();
  assert.equal(loadSavedLocation(s), null);
  saveLocation(10.8, 106.7, 'manual', s);
  assert.deepEqual(loadSavedLocation(s), { lat: 10.8, lon: 106.7, source: 'manual' });
  saveLocation(16, 108, 'gps', s);
  assert.equal(loadSavedLocation(s).source, 'gps');
});

test('loadSavedLocation: ignores corrupt, out-of-range, or unknown-source data', () => {
  assert.equal(loadSavedLocation(fakeStorage({ location: 'not json' })), null);
  assert.equal(loadSavedLocation(fakeStorage({ location: JSON.stringify({ lat: 99, lon: 0, source: 'gps' }) })), null);
  assert.equal(loadSavedLocation(fakeStorage({ location: JSON.stringify({ lat: 1, lon: 1, source: 'wifi' }) })), null);
  assert.equal(loadSavedLocation(null), null); // no storage at all
});

test('saveLocation does not throw when storage is unavailable', () => {
  assert.doesNotThrow(() => saveLocation(1, 2, 'gps', null));
  assert.doesNotThrow(() => saveLocation(1, 2, 'gps', { setItem() { throw new Error('quota'); } }));
});

test('getGpsPosition: resolves coordinates', async () => {
  const geo = { getCurrentPosition: (ok) => ok({ coords: { latitude: 51.5, longitude: -0.12 } }) };
  assert.deepEqual(await getGpsPosition(geo), { lat: 51.5, lon: -0.12 });
});

test('getGpsPosition: maps error codes to readable reasons', async () => {
  const failing = (code) => ({ getCurrentPosition: (_ok, err) => err({ code }) });
  await assert.rejects(getGpsPosition(failing(1)), { message: 'denied' });
  await assert.rejects(getGpsPosition(failing(2)), { message: 'unavailable' });
  await assert.rejects(getGpsPosition(failing(3)), { message: 'timeout' });
});

test('getGpsPosition: rejects when geolocation does not exist', async () => {
  await assert.rejects(getGpsPosition(undefined), { message: 'unsupported' });
});

test('default location is valid', () => {
  assert.ok(validateLatLon(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon));
});
