import { useEffect, useState } from 'react';
import type { Card, Detail, Episode, Kind } from './types';

async function get<T>(path: string): Promise<T> {
  const res = await fetch('/api' + path);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ${res.status}`);
  }
  return res.json();
}

export const api = {
  trending: () => get<{ movies: Card[]; tv: Card[] }>('/trending'),
  search: (q: string, type: 'all' | Kind) => get<Card[]>(`/search?q=${encodeURIComponent(q)}&type=${type}`),
  detail: (kind: Kind, id: number) => get<Detail>(`/${kind}/${id}`),
  season: (id: number, n: number) => get<Episode[]>(`/tv/${id}/season/${n}`),
};

export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [s, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  useEffect(() => {
    let live = true;
    set({ loading: true });
    load()
      .then((data) => live && set({ data, loading: false }))
      .catch((e: Error) => live && set({ error: e.message, loading: false }));
    return () => { live = false; };
  }, deps);
  return s;
}
