import { useEffect, useState } from 'react';
import { api, usePaged } from './api';
import { AuthPage, Profile } from './Account';
import { useAuth } from './auth';
import { Detail } from './Detail';
import { Grid, More, Status, Tile } from './ui';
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

function Shelf({ title, kind, list }: { title: string; kind: Kind; list: 'trending' | 'top' | 'now' }) {
  const p = usePaged((page) => api.browse(kind, list, page), [kind, list]);
  return (
    <section>
      <h2>{title}</h2>
      <Status loading={p.loading && p.items.length === 0} error={p.error} />
      {p.items.length > 0 && (
        <ul className="strip">
          {p.items.map((c, i) => <Tile key={c.mediaType + c.id} c={c} rank={list === 'now' ? undefined : i + 1} />)}
          {p.hasMore && <li className="more-tile"><More hasMore loading={p.loading} onClick={p.more} /></li>}
        </ul>
      )}
    </section>
  );
}

function Home() {
  return (
    <>
      <Shelf title="Filmes em tendência esta semana" kind="movie" list="trending" />
      <Shelf title="Séries em tendência esta semana" kind="tv" list="trending" />
      <Shelf title="Filmes em cartaz" kind="movie" list="now" />
      <Shelf title="Séries no ar" kind="tv" list="now" />
      <Shelf title="Filmes mais bem avaliados" kind="movie" list="top" />
      <Shelf title="Séries mais bem avaliadas" kind="tv" list="top" />
    </>
  );
}

function Results({ q, type }: { q: string; type: 'all' | Kind }) {
  const p = usePaged((page) => api.search(q, type, page), [q, type]);
  return (
    <section>
      <h2>Resultados para «{q}»</h2>
      <Status loading={p.loading && p.items.length === 0} error={p.error} />
      {p.items.length > 0 && <Grid items={p.items} />}
      {!p.loading && !p.error && p.items.length === 0 && <p className="status">Nenhum resultado. Experimente outro título ou mude o filtro.</p>}
      <More hasMore={p.hasMore} loading={p.loading} onClick={p.more} />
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
  const auth = useAuth();
  const wl = useWatchlist(auth.user?.id);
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
