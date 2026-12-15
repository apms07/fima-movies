import express, { NextFunction, Request, Response, Router } from 'express';
import { checkPassword, endSession, hashPassword, loadUser, requireUser, startSession } from './auth';
import { all, one, run } from './db';
import { HttpError } from './tmdb';
import type { Card, MyTitle, Profile, RatingRow, User } from './types';

const h = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) =>
  Promise.resolve(fn(req, res)).then((d) => { if (d !== undefined) res.json(d); }).catch(next);

// ---- validação ----
const bad = (what: string) => new HttpError(400, `${what}: valor inválido`);
const int = (v: unknown, min: number, max: number, what: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw bad(what);
  return n;
};
const text = (v: unknown, max: number, what: string) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw bad(what);
  return v.trim();
};
const oneOf = <T extends string>(v: unknown, list: readonly T[]) => {
  if (!list.includes(v as T)) throw bad('Tipo');
  return v as T;
};
function credentials(body: any) {
  const username = String(body?.username ?? '').trim();
  const password = String(body?.password ?? '');
  if (!/^[\w.-]{3,20}$/.test(username)) throw new HttpError(400, 'Nome de utilizador: 3 a 20 caracteres (letras, números, _ . -)');
  if (password.length < 8 || password.length > 72) throw new HttpError(400, 'A password deve ter entre 8 e 72 caracteres');
  return { username, password };
}

// limite simples de tentativas falhadas de login (5 por 15 min, por IP + utilizador)
const fails = new Map<string, { n: number; until: number }>();

export const account = Router();
account.use(express.json({ limit: '10kb' }), loadUser, (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

account.post('/auth/register', h(async (req, res) => {
  const { username, password } = credentials(req.body);
  if (one('SELECT 1 FROM users WHERE username = ?', username)) throw new HttpError(409, 'Esse nome de utilizador já existe');
  const r = run('INSERT INTO users (username, password_hash) VALUES (?, ?)', username, await hashPassword(password));
  const id = Number(r.lastInsertRowid);
  startSession(res, id);
  res.status(201);
  return { user: { id, username } };
}));

account.post('/auth/login', h(async (req, res) => {
  const { username, password } = credentials(req.body);
  const key = `${req.ip}|${username.toLowerCase()}`;
  const f = fails.get(key);
  if (f && f.n >= 5 && f.until > Date.now()) throw new HttpError(429, 'Demasiadas tentativas. Tente novamente dentro de alguns minutos.');
  const u = one<{ id: number; username: string; password_hash: string }>('SELECT id, username, password_hash FROM users WHERE username = ?', username);
  if (!u || !(await checkPassword(password, u.password_hash))) {
    fails.set(key, { n: (f && f.until > Date.now() ? f.n : 0) + 1, until: Date.now() + 15 * 60e3 });
    throw new HttpError(401, 'Nome de utilizador ou password incorretos');
  }
  fails.delete(key);
  startSession(res, u.id);
  return { user: { id: u.id, username: u.username } };
}));

account.post('/auth/logout', h((req, res) => { endSession(req, res); return { ok: true }; }));

account.get('/me', h((req) => ({
  user: req.userId ? one<User>('SELECT id, username FROM users WHERE id = ?', req.userId) ?? null : null,
})));

// ---- tudo o que está abaixo exige sessão ----
const me = Router();
me.use(requireUser);
account.use('/me', me);

type Fav = { kind: 'movie' | 'tv'; tmdb_id: number; title: string; year: string; poster: string | null; rating: number };

me.get('/profile', h((req) => {
  const uid = req.userId!;
  const card = (f: Fav): Card => ({ id: f.tmdb_id, mediaType: f.kind, title: f.title, year: f.year, poster: f.poster, rating: f.rating });
  const favs = all<Fav>('SELECT kind, tmdb_id, title, year, poster, rating FROM favorites WHERE user_id = ? ORDER BY created_at DESC, rowid DESC', uid);
  const movies = favs.filter((f) => f.kind === 'movie').map(card);
  const tv = favs.filter((f) => f.kind === 'tv').map(card);
  const agg = one<{ n: number; avg: number | null }>('SELECT COUNT(*) AS n, AVG(score) AS avg FROM ratings WHERE user_id = ?', uid)!;
  return {
    user: one<User>('SELECT id, username FROM users WHERE id = ?', uid)!,
    stats: { favMovies: movies.length, favTv: tv.length, rated: agg.n, average: agg.avg === null ? null : Math.round(agg.avg * 10) / 10 },
    movies, tv,
    ratings: all<RatingRow>('SELECT kind, tmdb_id AS id, season, episode, score, title FROM ratings WHERE user_id = ? ORDER BY updated_at DESC, rowid DESC LIMIT 100', uid),
  } satisfies Profile;
}));

me.get('/title/:kind/:id', h((req) => {
  const uid = req.userId!;
  const kind = oneOf(req.params.kind, ['movie', 'tv'] as const);
  const id = int(req.params.id, 1, 1e9, 'Id');
  return {
    favorite: !!one('SELECT 1 FROM favorites WHERE user_id = ? AND kind = ? AND tmdb_id = ?', uid, kind, id),
    ratings: all<MyTitle['ratings'][number]>('SELECT season, episode, score FROM ratings WHERE user_id = ? AND tmdb_id = ? AND kind IN (?, ?)', uid, id, kind, kind === 'tv' ? 'episode' : 'movie'),
  } satisfies MyTitle;
}));

me.put('/favorites/:kind/:id', h((req) => {
  const kind = oneOf(req.params.kind, ['movie', 'tv'] as const);
  const id = int(req.params.id, 1, 1e9, 'Id');
  const b = req.body ?? {};
  const poster = typeof b.poster === 'string' && b.poster.startsWith('https://image.tmdb.org/') ? b.poster : null;
  run(`INSERT INTO favorites (user_id, kind, tmdb_id, title, year, poster, rating) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, kind, tmdb_id) DO UPDATE SET title = excluded.title, year = excluded.year, poster = excluded.poster, rating = excluded.rating`,
    req.userId!, kind, id, text(b.title, 200, 'Título'), String(b.year ?? '').slice(0, 4), poster, int(Math.round(Number(b.rating) * 10), 0, 100, 'Rating') / 10);
  return { ok: true };
}));

me.delete('/favorites/:kind/:id', h((req) => {
  run('DELETE FROM favorites WHERE user_id = ? AND kind = ? AND tmdb_id = ?', req.userId!, oneOf(req.params.kind, ['movie', 'tv'] as const), int(req.params.id, 1, 1e9, 'Id'));
  return { ok: true };
}));

me.put('/ratings', h((req) => {
  const b = req.body ?? {};
  const kind = oneOf(b.kind, ['movie', 'tv', 'episode'] as const);
  const season = kind === 'episode' ? int(b.season, 1, 200, 'Temporada') : 0;
  const episode = kind === 'episode' ? int(b.episode, 1, 10000, 'Episódio') : 0;
  run(`INSERT INTO ratings (user_id, kind, tmdb_id, season, episode, score, title) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, kind, tmdb_id, season, episode)
       DO UPDATE SET score = excluded.score, title = excluded.title, updated_at = CURRENT_TIMESTAMP`,
    req.userId!, kind, int(b.id, 1, 1e9, 'Id'), season, episode, int(b.score, 1, 10, 'Nota'), text(b.title, 200, 'Título'));
  return { ok: true };
}));

me.delete('/ratings/:kind/:id/:season/:episode', h((req) => {
  run('DELETE FROM ratings WHERE user_id = ? AND kind = ? AND tmdb_id = ? AND season = ? AND episode = ?',
    req.userId!, oneOf(req.params.kind, ['movie', 'tv', 'episode'] as const), int(req.params.id, 1, 1e9, 'Id'),
    int(req.params.season, 0, 200, 'Temporada'), int(req.params.episode, 0, 10000, 'Episódio'));
  return { ok: true };
}));
