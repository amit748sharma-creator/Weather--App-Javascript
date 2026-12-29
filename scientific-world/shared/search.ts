// Forgiving product search shared by the Worker (and unit tests).
// The catalogue is small, so we score every product in memory: partial words,
// plurals, small typos, word order and a few common synonyms all match.

export interface SearchDoc {
  id: number;
  name: string;
  brand: string;
  merchant: string;
  category: string; // primary + extra category names, subcategory name
  text: string;     // short description + features
}

const STOP = new Set([
  'a', 'an', 'the', 'for', 'of', 'and', 'or', 'with', 'in', 'on', 'to', 'by', 'from', 'my', 'me', 'i',
  'best', 'top', 'good', 'buy', 'online', 'india', 'price', 'new', 'latest',
  'ke', 'ki', 'ka', 'ko', 'liye', 'lie', 'wala', 'wali', 'wale', 'aur', 'hai', 'h', 'koi', 'kuch',
]);

// Each group is treated as one word. Keep entries lowercase and stemmed.
const SYNONYMS: string[][] = [
  ['mic', 'microphone', 'mike', 'condenser'],
  ['earphone', 'earbud', 'headphone', 'headset', 'tws', 'airpod', 'earpod'],
  ['phone', 'mobile', 'smartphone'],
  ['laptop', 'notebook'],
  ['watch', 'smartwatch'],
  ['keychain', 'keyring', 'key chain'],
  ['telescope', 'binocular'],
  ['speaker', 'soundbar'],
  ['charger', 'adapter'],
  ['powerbank', 'power bank'],
  ['cam', 'camera', 'webcam'],
  ['light', 'lamp', 'led'],
  ['gift', 'present'],
  ['book', 'novel'],
  ['game', 'gaming', 'gamer'],
  ['kid', 'child', 'children'],
];

export function normalize(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Very small English stemmer: mics → mic, batteries → battery, glasses → glass. */
export function stem(w: string): string {
  if (w.length <= 3 || /\d/.test(w)) return w;
  if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
  if (/(ss|sh|ch|x)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us')) return w.slice(0, -1);
  return w;
}

export function tokenize(s: string): string[] {
  return normalize(s).split(' ').filter(Boolean).map(stem);
}

/** Query words: stemmed, stopwords dropped (unless that leaves nothing), max 8. */
export function queryTokens(q: string): string[] {
  const all = tokenize(q.slice(0, 100));
  const kept = all.filter((t) => !STOP.has(t));
  return [...new Set(kept.length ? kept : all)].slice(0, 8);
}

const SYN_INDEX = new Map<string, string[]>();
for (const g of SYNONYMS) {
  const words = g.map((x) => x.replace(/\s+/g, ''));
  for (const w of words) SYN_INDEX.set(w, words);
}
const variantCache = new Map<string, string[]>();
/** The word plus synonyms of any synonym it spells, starts or nearly spells ("earphon" → earbud, headphone…). */
function variants(t: string): string[] {
  const hit = variantCache.get(t);
  if (hit) return hit;
  const out = new Set([t]);
  for (const [key, group] of SYN_INDEX) {
    if (key === t || (t.length >= 3 && key.startsWith(t)) || (t.length >= 5 && editDistance(t, key, 1) <= 1)) group.forEach((g) => out.add(g));
  }
  const list = [...out];
  if (variantCache.size > 500) variantCache.clear();
  variantCache.set(t, list);
  return list;
}

/** Damerau-Levenshtein distance with an early exit once it exceeds max. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const m = a.length, n = b.length;
  let prev2 = new Array(n + 1).fill(0);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[n];
}

const allowedTypos = (len: number) => (len >= 8 ? 2 : len >= 5 ? 1 : 0);

/** How well a query token matches one word of a document (0 = no match, 1 = exact). */
export function wordMatch(t: string, w: string, fuzzy = true): number {
  if (w === t) return 1;
  if (w.startsWith(t)) return t.length >= 2 ? 0.85 : 0; // "micro" → "microphone"
  if (t.length >= 4 && w.includes(t)) return 0.6;        // "phone" → "smartphone"
  const k = fuzzy ? allowedTypos(t.length) : 0;
  if (!k) return 0;
  if (editDistance(t, w, k) <= k) return 0.7;            // "microphon", "keychian"
  // Typo inside a prefix: "micraphone" vs "microphone", "fifne" vs "fifine".
  for (const len of [t.length, t.length + 1, t.length - 1]) {
    if (len >= 3 && w.length > len && editDistance(t, w.slice(0, len), k) <= k) return 0.55;
  }
  return 0;
}

const FIELDS = [['name', 5], ['brand', 4], ['category', 3], ['merchant', 2], ['text', 1]] as const;
type Field = (typeof FIELDS)[number][0];
export type Indexed = { doc: SearchDoc; words: Record<Field, string[]>; joined: Record<Field, string> };

export function indexDocs(docs: SearchDoc[]): Indexed[] {
  return docs.map((doc) => {
    const words = {} as Record<Field, string[]>;
    const joined = {} as Record<Field, string>;
    for (const [f] of FIELDS) { words[f] = [...new Set(tokenize(doc[f] || ''))]; joined[f] = words[f].join(''); }
    return { doc, words, joined };
  });
}

function tokenScore(t: string, d: Indexed): number {
  let best = 0;
  for (const v of variants(t)) {
    for (const [f, weight] of FIELDS) {
      for (const w of d.words[f]) {
        const m = wordMatch(v, w, v === t); // typos only on what the user typed, not on synonyms
        if (m) best = Math.max(best, m * weight * (v === t ? 1 : 0.9));
      }
      // "key chain" typed for "keychain" or "power bank" for "powerbank".
      if (v.length >= 4 && d.joined[f].includes(v)) best = Math.max(best, 0.6 * weight);
    }
  }
  return best;
}

export interface SearchResult { ids: number[]; scores: Map<number, number>; relaxed: boolean }

/**
 * Every query word must match (AND). If nothing matches that way, fall back to
 * products that match most of the words, and flag the result as relaxed.
 */
export function searchDocs(index: Indexed[], q: string): SearchResult {
  const tokens = queryTokens(q);
  const scores = new Map<number, number>();
  if (!tokens.length) return { ids: [], scores, relaxed: false };
  // Two adjacent words may form one ("key chain"): add the joined pair as an optional token.
  const pairs = tokens.slice(1).map((t, i) => tokens[i] + t);
  const partial: { id: number; hits: number; score: number }[] = [];
  for (const d of index) {
    let hits = 0, score = 0;
    const per = tokens.map((t) => tokenScore(t, d));
    per.forEach((s) => { if (s > 0) { hits++; score += s; } });
    pairs.forEach((p, i) => {
      if (per[i] && per[i + 1]) return;
      const s = tokenScore(p, d);
      if (s > 0) { score += s; hits += (per[i] ? 0 : 1) + (per[i + 1] ? 0 : 1); }
    });
    if (hits >= tokens.length) scores.set(d.doc.id, score);
    else if (hits > 0) partial.push({ id: d.doc.id, hits, score });
  }
  let relaxed = false;
  if (!scores.size && partial.length) {
    relaxed = true;
    const need = Math.max(1, Math.ceil(tokens.length / 2));
    for (const p of partial) if (p.hits >= need) scores.set(p.id, p.score + p.hits * 10);
  }
  const ids = [...scores.keys()].sort((a, b) => scores.get(b)! - scores.get(a)! || b - a);
  return { ids, scores, relaxed };
}

/** Suggest a corrected query from words that appear in the catalogue ("microfone" → "microphone"). */
export function didYouMean(index: Indexed[], q: string): string | null {
  const vocab = new Set<string>();
  for (const d of index) for (const [f] of FIELDS) if (f !== 'text') for (const w of d.words[f]) if (w.length >= 3) vocab.add(w);
  for (const g of SYN_INDEX.values()) for (const w of g) vocab.add(w);
  const tokens = queryTokens(q);
  let changed = false;
  const out = tokens.map((t) => {
    if (vocab.has(t) || [...vocab].some((w) => w.startsWith(t))) return t;
    const k = allowedTypos(t.length);
    if (!k) return t;
    let best = t, bestD = k + 1;
    for (const w of vocab) {
      const dist = editDistance(t, w, k);
      if (dist < bestD) { bestD = dist; best = w; }
    }
    if (best !== t) changed = true;
    return best;
  });
  return changed ? out.join(' ') : null;
}
