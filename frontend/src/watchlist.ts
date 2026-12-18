import { useEffect, useState } from 'react';
import type { Card } from './types';

const same = (a: Pick<Card, 'id' | 'mediaType'>, b: Pick<Card, 'id' | 'mediaType'>) =>
  a.id === b.id && a.mediaType === b.mediaType;

const read = (key: string): Card[] => {
  try { return JSON.parse(localStorage.getItem(key) ?? '[]'); } catch { return []; }
};

// Cada conta tem a sua lista no LocalStorage; o visitante usa a chave antiga "quero-ver".
export function useWatchlist(userId?: string | null) {
  const key = userId ? `quero-ver:${userId}` : 'quero-ver';
  const [list, setList] = useState<Card[]>(() => read(key));
  useEffect(() => setList(read(key)), [key]);

  const has = (c: Pick<Card, 'id' | 'mediaType'>) => list.some((x) => same(x, c));
  const toggle = (c: Card) => {
    const next = has(c) ? list.filter((x) => !same(x, c)) : [...list, c];
    setList(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return { list, has, toggle };
}
export type Watchlist = ReturnType<typeof useWatchlist>;