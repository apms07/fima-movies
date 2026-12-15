import './env';
import type { Card, Detail, Episode, Kind, Page } from './types';
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// ---- Cache simples em memória (TTL + limite de entradas) ----
const store = new Map<string, { exp: number; data: unknown }>();
const TTL = (Number(process.env.CACHE_TTL_SECONDS) || 600) * 1000;
const MAX_ENTRIES = 500;

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.exp > Date.now()) return hit.data as T;
  const data = await load();
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);
  store.set(key, { exp: Date.now() + TTL, data });
  return data;
}

// ---- Cliente TMDB (credenciais só aqui, nunca vão para o frontend) ----
async function tmdb<T = any>(path: string, params: Record<string, string> = {}): Promise<T> {
  const token = process.env.TMDB_BEARER_TOKEN;
  const key = process.env.TMDB_API_KEY;
  if (!token && !key) throw new HttpError(500, 'Credenciais TMDB em falta no servidor');

  const url = new URL('https://api.themoviedb.org/3' + path);
  url.searchParams.set('language', 'pt-PT');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (!token) url.searchParams.set('api_key', key!);

    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => {
    throw new HttpError(502, 'Não foi possível contactar a TMDB');
  });
  if (res.status === 404) throw new HttpError(404, 'Título não encontrado');
  if (res.status === 401) throw new HttpError(502, 'Credenciais TMDB inválidas');
  if (res.status === 429) throw new HttpError(429, 'Limite de pedidos da TMDB excedido');
  if (!res.ok) throw new HttpError(502, 'Falha ao contactar a TMDB');
  return res.json() as Promise<T>;
}

// ---- Normalização ----
const img = (p: string | null, size = 'w342') => (p ? `https://image.tmdb.org/t/p/${size}${p}` : null);
const round = (n?: number) => Math.round((n ?? 0) * 10) / 10;

const toCard = (r: any, kind?: Kind): Card => ({
  id: r.id,
  mediaType: kind ?? r.media_type,
  title: r.title ?? r.name ?? '',
  year: (r.release_date ?? r.first_air_date ?? '').slice(0, 4),
  poster: img(r.poster_path),
  rating: round(r.vote_average),
});

export const trending = () =>
  cached('trending', async () => {
    const [m, t] = await Promise.all([tmdb('/trending/movie/week'), tmdb('/trending/tv/week')]);
    return {
      movies: m.results.map((r: any) => toCard(r, 'movie')),
      tv: t.results.map((r: any) => toCard(r, 'tv')),
    };
  });

const MAX_PAGES = 500; // limite da TMDB
const toPage = (d: any, results: Card[]): Page<Card> => ({
  results, page: d.page, totalPages: Math.min(d.total_pages ?? 1, MAX_PAGES),
});

export const search = (q: string, type: 'all' | Kind, page = 1) =>
  cached<Page<Card>>(`search:${type}:${q.toLowerCase()}:${page}`, async () => {
    const d = await tmdb(`/search/${type === 'all' ? 'multi' : type}`, { query: q, page: String(page) });
    const cards = d.results
      .filter((r: any) => type !== 'all' || r.media_type === 'movie' || r.media_type === 'tv')
      .map((r: any) => toCard(r, type === 'all' ? undefined : type));
    return toPage(d, cards);
  });

export type BrowseList = 'trending' | 'top' | 'now';
const ENDPOINTS: Record<BrowseList, Record<Kind, string>> = {
  trending: { movie: '/trending/movie/week', tv: '/trending/tv/week' },
  top: { movie: '/movie/top_rated', tv: '/tv/top_rated' },
  now: { movie: '/movie/now_playing', tv: '/tv/on_the_air' },
};

export const browse = (kind: Kind, list: BrowseList, page = 1) =>
  cached<Page<Card>>(`browse:${list}:${kind}:${page}`, async () => {
    const d = await tmdb(ENDPOINTS[list][kind], { page: String(page) });
    return toPage(d, d.results.map((r: any) => toCard(r, kind)));
  });

export const season = (id: number, n: number) =>
  cached<Episode[]>(`tv:${id}:s${n}`, async () => {
    const d = await tmdb(`/tv/${id}/season/${n}`);
    return (d.episodes ?? []).map((e: any) => ({
      number: e.episode_number, name: e.name, overview: e.overview ?? '',
      rating: round(e.vote_average), votes: e.vote_count ?? 0, airDate: e.air_date ?? null,
    }));
  });
