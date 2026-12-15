# Fima Movies — catálogo de filmes e séries (TMDB)

React + TypeScript (Vite) no frontend; Node 22.13+ com Express + TypeScript no backend, que faz de proxy à TMDB com cache em memória e HTTPS forçado em produção.

## 1. Chave da TMDB
Em https://www.themoviedb.org/settings/api copie o **API Read Access Token** (começa por `eyJ`) ou a **API Key (v3)**.

## 2. Instalar (na pasta raiz `fima-movies`)
```bash
npm run setup
```

## 3. Configurar a chave
```bash
copy backend\.env.example backend\.env
notepad backend\.env
```
Preencha **uma** linha, sem aspas nem espaços, e guarde (Ctrl+S):
```
TMDB_BEARER_TOKEN=eyJ...
```
ou `TMDB_API_KEY=...`. O nome do ficheiro tem de ser exatamente `.env`, dentro de `backend`.

## 4. Arrancar (API + site)
```bash
npm run dev
```
Abra http://localhost:5173. Para diagnóstico: http://localhost:3001/api/health deve mostrar `"tmdbCredentials": true`.

## Produção
```bash
cd frontend && npm run build
cd ../backend && npm run build && npm start
```
Com `NODE_ENV=production`, HTTP é redirecionado (308) para HTTPS, lê-se `x-forwarded-proto` e as respostas levam HSTS; em `localhost` é ignorado. O Express serve também `frontend/dist`.

## API
`GET /api/health` · `/api/trending` · `/api/search?q=&type=all|movie|tv` · `/api/movie/:id` · `/api/tv/:id` · `/api/tv/:id/season/:n`

Cache: `CACHE_TTL_SECONDS` (omissão 600). Lista «Quero ver» em `localStorage`.

## Contas e perfis
- Registo e login com nome de utilizador e password (hash `scrypt`, sessão em cookie `httpOnly` + `SameSite=Lax`, `Secure` em produção). Limite de 5 tentativas falhadas de login por 15 min.
- Base de dados SQLite em `backend/data/fima.db` (criada automaticamente, fora do Git). Usa o módulo nativo `node:sqlite`, por isso **requer Node 22.13 ou superior** (`node -v`).
- Perfil (`#/perfil`): filmes e séries favoritos, estatísticas e lista de avaliações. Nos detalhes: nota de 1 a 10 por filme, série e episódio, e botão de favoritos.
- Rotas: `POST /api/auth/register|login|logout`, `GET /api/me`, `GET /api/me/profile`, `GET /api/me/title/:kind/:id`, `PUT|DELETE /api/me/favorites/:kind/:id`, `PUT /api/me/ratings`, `DELETE /api/me/ratings/:kind/:id/:season/:episode`.
