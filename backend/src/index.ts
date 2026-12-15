import './env';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { account } from './account';
import { BrowseList, HttpError, browse, detail, search, season, trending } from './tmdb';

const app = express();
const prod = process.env.NODE_ENV === 'production';
app.disable('x-powered-by');
app.set('trust proxy', true); // atrás de proxy reverso (Nginx, Render, Heroku…)

// HTTPS forçado em produção; localhost fica sempre em HTTP
app.use((req, res, next) => {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '');
  if (!prod || local) return next();
  const proto = String(req.headers['x-forwarded-proto'] ?? req.protocol).split(',')[0].trim();
  if (proto !== 'https') return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

const wrap = (fn: (req: Request) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => fn(req).then((d) => res.json(d)).catch(next);

const num = (v: string) => {
  if (!/^\d{1,9}$/.test(v)) throw new HttpError(400, 'Parâmetro inválido');
  return Number(v);
};

const pageOf = (req: Request) => Math.min(Math.max(num(String(req.query.page ?? '1')), 1), 500);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', uptime: process.uptime(), tmdbCredentials: !!(process.env.TMDB_BEARER_TOKEN || process.env.TMDB_API_KEY) }));
app.get('/api/trending', wrap(() => trending()));
app.get('/api/browse', wrap(async (req) => {
  const kind = String(req.query.kind);
  const list = String(req.query.list);
  if (kind !== 'movie' && kind !== 'tv') throw new HttpError(400, 'Tipo inválido');
  if (!['trending', 'top', 'now'].includes(list)) throw new HttpError(400, 'Lista inválida');
  return browse(kind, list as BrowseList, pageOf(req));
}));
app.get('/api/search', wrap(async (req) => {
  const q = String(req.query.q ?? '').trim();
  const type = String(req.query.type ?? 'all');
  if (q.length < 2) throw new HttpError(400, 'Pesquisa demasiado curta');
  if (!['all', 'movie', 'tv'].includes(type)) throw new HttpError(400, 'Tipo inválido');
  return search(q, type as 'all' | 'movie' | 'tv', pageOf(req));
}));
app.get('/api/movie/:id', wrap((req) => detail('movie', num(req.params.id))));
app.get('/api/tv/:id', wrap((req) => detail('tv', num(req.params.id))));
app.get('/api/tv/:id/season/:n', wrap((req) => season(num(req.params.id), num(req.params.n))));
app.use('/api', account);
app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Rota inexistente')));

// Em produção o Express serve também o build do frontend
const dist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(dist)) app.use(express.static(dist));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status = err instanceof HttpError ? err.status : (err as { status?: number }).status === 400 ? 400 : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: err instanceof HttpError ? err.message : status === 400 ? 'Pedido inválido' : 'Erro interno do servidor' });
});

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => console.log(`API em http://localhost:${port}`));
