// Loads the star and constellation data built by tools/build-data.mjs.
// readJson(path) -> Promise<object>. Defaults to fetch() for the browser;
// tests pass a function that reads from disk.

const fetchJson = (path) => fetch(path).then((r) => {
  if (!r.ok) throw new Error(`Failed to load ${path}: ${r.status}`);
  return r.json();
});

export async function loadCatalog(readJson = fetchJson, base = 'data/') {
  const [starData, conData, messierData, meteorData] = await Promise.all([
    readJson(base + 'stars.json'),
    readJson(base + 'constellations.json'),
    readJson(base + 'messier.json'),
    readJson(base + 'meteors.json'),
  ]);

  const stars = starData.stars.map(([ra, dec, mag, ci, name]) => ({ ra, dec, mag, ci, name }));
  return { stars, constellations: conData.constellations, messier: messierData.messier, meteors: meteorData.showers };
}
