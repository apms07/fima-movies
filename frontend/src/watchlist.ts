import { useEffect, useState } from 'react';
import type { Card } from './types';

const KEY = 'quero-ver';
const same = (a: Pick<Card, 'id' | 'mediaType'>, b: Pick<Card, 'id' | 'mediaType'>) =>
  a.id === b.id && a.mediaType === b.mediaType;

export function useWatchlist() {
  const [list, setList] = useState<Card[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
  });
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(list)), [list]);
  const has = (c: Pick<Card, 'id' | 'mediaType'>) => list.some((x) => same(x, c));
  const toggle = (c: Card) => setList((l) => (l.some((x) => same(x, c)) ? l.filter((x) => !same(x, c)) : [...l, c]));
  return { list, has, toggle };
}
export type Watchlist = ReturnType<typeof useWatchlist>;
