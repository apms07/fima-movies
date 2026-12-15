import { useEffect, useState } from 'react';
import { api, useAsync } from './api';
import { AuthPage, Profile } from './Account';
import { useAuth } from './auth';
import { Detail } from './Detail';
import { Grid, Status, Tile } from './ui';
import type { Card, Kind } from './types';
import { useWatchlist, Watchlist } from './watchlist';

function useHash() {
  const [h, set] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    const f = () => set(location.hash.slice(1) || '/');
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h;
}

function useDebounced<T>(value: T, ms = 350) {
  const [v, set] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => set(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Home() {
  const { data, loading, error } = useAsync(api.trending, []);
  return (
    <>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <section><h2>Filmes em destaque esta semana</h2><Grid items={data.movies} /></section>
          <section><h2>Séries em destaque esta semana</h2><Grid items={data.tv} /></section>
        </>
      )}
    </>
  );
}

function Results({ q, type }: { q: string; type: 'all' | Kind }) {
  const { data, loading, error } = useAsync(() => api.search(q, type), [q, type]);
  return (
    <section>
      <h2>Resultados para «{q}»</h2>
      <Status loading={loading} error={error} />
      {data && (data.length ? <Grid items={data} /> : <p className="status">Nenhum resultado. Experimente outro título ou mude o filtro.</p>)}
    </section>
  );
}

function List({ wl }: { wl: Watchlist }) {
  return (
    <section>
      <h2>Quero ver</h2>
      {wl.list.length === 0 ? (
        <p className="status">A lista está vazia. Abra um filme ou série e use «Adicionar à lista».</p>
      ) : (
        <ul className="grid">{wl.list.map((c) => <Tile key={c.mediaType + c.id} c={c} onRemove={() => wl.toggle(c)} />)}</ul>
      )}
    </section>
  );
}

export default function App() {
  const hash = useHash();
  const wl = useWatchlist();
  const auth = useAuth();
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | Kind>('all');
  const dq = useDebounced(q.trim());
  const m = hash.match(/^\/(movie|tv)\/(\d+)$/);

  useEffect(() => { setQ(''); window.scrollTo(0, 0); }, [hash]);

  let view;
  if (dq.length >= 2) view = <Results q={dq} type={type} />;
  else if (m) view = <Detail key={hash} kind={m[1] as Kind} id={Number(m[2])} wl={wl} auth={auth} />;
  else if (hash === '/lista') view = <List wl={wl} />;
  else if (hash === '/entrar') view = <AuthPage auth={auth} />;
  else if (hash === '/perfil') view = <Profile auth={auth} />;
  else view = <Home />;

  return (
    <>
      <header className="top">
        <a className="brand" href="#/">Fima Movies</a>
        <nav aria-label="Principal">
          <a href="#/" aria-current={hash === '/' ? 'page' : undefined}>Início</a>
          <a href="#/lista" aria-current={hash === '/lista' ? 'page' : undefined}>Quero ver ({wl.list.length})</a>
          {auth.user ? (
            <>
              <a href="#/perfil" aria-current={hash === '/perfil' ? 'page' : undefined}>{auth.user.username}</a>
              <button className="link" onClick={() => auth.logout().then(() => { location.hash = '#/'; })}>Sair</button>
            </>
          ) : auth.user === null ? (
            <a href="#/entrar" aria-current={hash === '/entrar' ? 'page' : undefined}>Entrar</a>
          ) : null}
        </nav>
        <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar título" aria-label="Pesquisar título" />
          <select value={type} onChange={(e) => setType(e.target.value as 'all' | Kind)} aria-label="Categoria">
            <option value="all">Todos</option>
            <option value="movie">Filmes</option>
            <option value="tv">Séries</option>
          </select>
        </form>
      </header>
      <main>{view}</main>
      <footer>
        <p>Dados e imagens fornecidos pela TMDB. Este produto usa a API da TMDB mas não é endossado nem certificado pela TMDB.</p>
      </footer>
    </>
  );
}
