import { useEffect, useRef, useState } from 'react';
import type { Card, Detail, Episode, Kind, MyTitle, Page, Profile, RatedKind, User } from './types';

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b.error ?? `Erro ${res.status}`);
  }
  return res.json();
}
const get = <T>(path: string) => send<T>('GET', path);

export const api = {
  trending: () => get<{ movies: Card[]; tv: Card[] }>('/trending'),
  search: (q: string, type: 'all' | Kind, page = 1) => get<Page<Card>>(`/search?q=${encodeURIComponent(q)}&type=${type}&page=${page}`),
  browse: (kind: Kind, list: 'trending' | 'top' | 'now', page = 1) => get<Page<Card>>(`/browse?kind=${kind}&list=${list}&page=${page}`),  
  detail: (kind: Kind, id: number) => get<Detail>(`/${kind}/${id}`),
  season: (id: number, n: number) => get<Episode[]>(`/tv/${id}/season/${n}`),

  me: () => get<{ user: User | null }>('/me'),
  login: (username: string, password: string) => send<{ user: User }>('POST', '/auth/login', { username, password }),
  register: (username: string, password: string) => send<{ user: User }>('POST', '/auth/register', { username, password }),
  logout: () => send('POST', '/auth/logout'),
  profile: () => get<Profile>('/me/profile'),
  mine: (kind: Kind, id: number) => get<MyTitle>(`/me/title/${kind}/${id}`),
  fav: (c: Card) => send('PUT', `/me/favorites/${c.mediaType}/${c.id}`, { title: c.title, year: c.year, poster: c.poster, rating: c.rating }),
  unfav: (kind: Kind, id: number) => send('DELETE', `/me/favorites/${kind}/${id}`),
  rate: (r: { kind: RatedKind; id: number; season: number; episode: number; score: number; title: string }) => send('PUT', '/me/ratings', r),
  unrate: (kind: RatedKind, id: number, season: number, episode: number) => send('DELETE', `/me/ratings/${kind}/${id}/${season}/${episode}`),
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

// Lista paginada: acumula páginas e ignora respostas de pedidos antigos
export function usePaged(load: (page: number) => Promise<Page<Card>>, deps: unknown[]) {
  const [s, set] = useState({ items: [] as Card[], page: 0, total: 1, loading: true, error: undefined as string | undefined });
  const gen = useRef(0);

  const fetchPage = (page: number, g: number) => {
    set((x) => ({ ...x, loading: true, error: undefined }));
    return load(page)
      .then((r) => g === gen.current && set((x) => ({
        items: page === 1 ? r.results : [...x.items, ...r.results.filter((n) => !x.items.some((o) => o.id === n.id && o.mediaType === n.mediaType))],
        page: r.page, total: r.totalPages, loading: false, error: undefined,
      })))
      .catch((e: Error) => g === gen.current && set((x) => ({ ...x, loading: false, error: e.message })));
  };

  useEffect(() => {
    gen.current++;
    set({ items: [], page: 0, total: 1, loading: true, error: undefined });
    fetchPage(1, gen.current);
  }, deps);

  return { ...s, hasMore: s.items.length > 0 && s.page < s.total, more: () => fetchPage(s.page + 1, gen.current) };
}
