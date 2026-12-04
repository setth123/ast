// Name search over everything the app can point at. Pure functions: no DOM.
//
// An entry is {kind, label, mag, ref, keys}:
//   kind  'body' | 'constellation' | 'star' | 'messier' | 'meteor' | 'sat'
//   ref   {kind, index}: index into the array that was passed to buildIndex
//   mag   brightness (smaller = brighter) or null when it varies / does not apply
//   keys  the normalised strings the entry can be found by

const KIND_RANK = { body: 0, constellation: 1, star: 2, messier: 3, meteor: 4, sat: 5 };

// Lower-case, strip accents, keep only letters and digits separated by single spaces.
// "Ptolemy´s  Cluster" -> "ptolemy s cluster", "NGC 224" -> "ngc 224".
export function normalize(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// A normalised name in the three shapes matching needs.
function makeKey(text) {
  const norm = normalize(text);
  return { norm, compact: norm.replace(/ /g, ''), words: norm.split(' ') };
}

// Entries for stars with a proper name, constellations, solar-system bodies and Messier
// objects. Each argument is optional.
export function buildIndex({ stars = [], constellations = [], bodies = [], messier = [], meteors = [], satellites = [] } = {}) {
  const entries = [];
  const add = (kind, label, mag, index, names) => {
    const keys = names.filter(Boolean).map(makeKey).filter((k) => k.norm);
    if (keys.length) entries.push({ kind, label, mag, ref: { kind, index }, keys });
  };

  bodies.forEach((b, i) => add('body', b.name, null, i, [b.name]));
  constellations.forEach((c, i) => add('constellation', c.name, null, i, [c.name]));
  stars.forEach((s, i) => { if (s.name) add('star', s.name, s.mag, i, [s.name]); });
  messier.forEach((m, i) => add('messier', m.name ? `${m.id} ${m.name}` : m.id, m.mag, i, [m.id, m.desig, m.name]));
  meteors.forEach((m, i) => add('meteor', m.name, null, i, [m.name, m.id])); // the radiant of a shower, found by its name or IMO code
  satellites.forEach((s, i) => add('sat', s.name, null, i, [s.name, ...(s.aliases || [])])); // ISS, Tiangong, Hubble: found whether or not their orbit is loaded
  return entries;
}

// Lower is better: 0 whole name, 1 start of the name, 2 start of a word, 3 anywhere. null = no match.
// The "compact" form (no spaces) lets "m31", "M 31" and "ngc224" all find "M31"/"NGC 224".
function score(key, q) {
  if (key.norm === q.norm || key.compact === q.compact) return 0;
  if (key.norm.startsWith(q.norm) || key.compact.startsWith(q.compact)) return 1;
  if (key.words.some((w) => w.startsWith(q.norm))) return 2;
  if (key.norm.includes(q.norm) || key.compact.includes(q.compact)) return 3;
  return null;
}

// Best matches for `query`, best first. Ties go to: bodies, constellations, stars, Messier;
// then brighter before fainter; then alphabetical.
export function search(index, query, limit = 8) {
  const q = makeKey(query);
  if (!q.norm) return [];

  const hits = [];
  for (const entry of index) {
    let best = null;
    for (const key of entry.keys) {
      const s = score(key, q);
      if (s !== null && (best === null || s < best)) best = s;
    }
    if (best !== null) hits.push({ entry, best });
  }

  hits.sort((a, b) =>
    a.best - b.best ||
    KIND_RANK[a.entry.kind] - KIND_RANK[b.entry.kind] ||
    (a.entry.mag ?? 99) - (b.entry.mag ?? 99) ||
    a.entry.label.localeCompare(b.entry.label)
  );
  return hits.slice(0, limit).map((h) => h.entry);
}
