import crypto from 'crypto';
import { promisify } from 'util';
import { NextFunction, Request, Response } from 'express';
import { one, run } from './db';
import { HttpError } from './tmdb';

declare module 'express-serve-static-core' {
  interface Request { userId?: number }
}

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');
const COOKIE = 'fima_session';
const DAYS = 30;

export async function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(pw, salt, 64)).toString('hex')}`;
}

export async function checkPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(':');
  const test = await scrypt(pw, Buffer.from(salt, 'hex'), 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

export function startSession(res: Response, userId: number) {
  const token = crypto.randomBytes(32).toString('hex'); // só o hash fica na base de dados
  run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', sha(token), userId, Date.now() + DAYS * 864e5);
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: DAYS * 864e5,
  });
}

const tokenOf = (req: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]+)`).exec(req.headers.cookie ?? '')?.[1];

export function endSession(req: Request, res: Response) {
  const t = tokenOf(req);
  if (t) run('DELETE FROM sessions WHERE token_hash = ?', sha(t));
  res.clearCookie(COOKIE);
}

export function loadUser(req: Request, _res: Response, next: NextFunction) {
  const t = tokenOf(req);
  if (t) req.userId = one<{ user_id: number }>('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?', sha(t), Date.now())?.user_id;
  next();
}

export function requireUser(req: Request, _res: Response, next: NextFunction) {
  next(req.userId ? undefined : new HttpError(401, 'Inicie sessão para continuar'));
}
