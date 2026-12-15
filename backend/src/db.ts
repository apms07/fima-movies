import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

const dir = path.resolve(__dirname, '../data');
fs.mkdirSync(dir, { recursive: true });
export const db = new DatabaseSync(path.join(dir, 'fima.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('movie','tv')),
  tmdb_id INTEGER NOT NULL,
  title TEXT NOT NULL, year TEXT NOT NULL, poster TEXT, rating REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, kind, tmdb_id)
);
-- filmes e séries: season = 0 e episode = 0; episódios: season e episode > 0
CREATE TABLE IF NOT EXISTS ratings (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('movie','tv','episode')),
  tmdb_id INTEGER NOT NULL,
  season INTEGER NOT NULL DEFAULT 0,
  episode INTEGER NOT NULL DEFAULT 0,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10),
  title TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, kind, tmdb_id, season, episode)
);
`);
db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());

export type Param = string | number | null;
export const one = <T>(sql: string, ...p: Param[]) => db.prepare(sql).get(...p) as unknown as T | undefined;
export const all = <T>(sql: string, ...p: Param[]) => db.prepare(sql).all(...p) as unknown as T[];
export const run = (sql: string, ...p: Param[]) => db.prepare(sql).run(...p);
