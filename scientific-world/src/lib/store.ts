import { useSyncExternalStore } from 'react';

// Wishlist, comparison and recently viewed live in localStorage only (no account, no server).
type Key = 'sw_wishlist' | 'sw_compare' | 'sw_recent';
const listeners = new Set<() => void>();
const memo = new Map<Key, { raw: string | null; val: number[] }>();

function read(key: Key): number[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked */ }
  const m = memo.get(key);
  if (m && m.raw === raw) return m.val;
  let val: number[];
  try { val = (JSON.parse(raw || '[]') as unknown[]).map(Number).filter((n) => Number.isInteger(n) && n > 0); } catch { val = []; }
  memo.set(key, { raw, val });
  return val;
}
function write(key: Key, ids: number[]) {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = () => l();
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage); };
};

export const MAX_COMPARE = 4;

export function useIds(key: Key) {
  return useSyncExternalStore(subscribe, () => read(key), () => []);
}

export const wishlist = {
  toggle(id: number) { const l = read('sw_wishlist'); write('sw_wishlist', l.includes(id) ? l.filter((x) => x !== id) : [id, ...l].slice(0, 200)); },
  remove(id: number) { write('sw_wishlist', read('sw_wishlist').filter((x) => x !== id)); },
  clear() { write('sw_wishlist', []); },
};

export const compare = {
  /** Returns false when the comparison is already full. */
  toggle(id: number): boolean {
    const l = read('sw_compare');
    if (l.includes(id)) { write('sw_compare', l.filter((x) => x !== id)); return true; }
    if (l.length >= MAX_COMPARE) return false;
    write('sw_compare', [...l, id]);
    return true;
  },
  remove(id: number) { write('sw_compare', read('sw_compare').filter((x) => x !== id)); },
  clear() { write('sw_compare', []); },
};

export const recent = {
  add(id: number) { write('sw_recent', [id, ...read('sw_recent').filter((x) => x !== id)].slice(0, 12)); },
  clear() { write('sw_recent', []); },
};
