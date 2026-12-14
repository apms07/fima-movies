# Fima Movies — catálogo de filmes e séries (TMDB)

React + TypeScript (Vite) no frontend; Node 18+ com Express + TypeScript no backend, que faz de proxy à TMDB com cache em memória e HTTPS forçado em produção.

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
