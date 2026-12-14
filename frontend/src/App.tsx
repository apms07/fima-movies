import { useEffect, useState } from 'react';
import { api, useAsync } from './api';
import { Detail } from './Detail';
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

function Status({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) return <p className="status">A carregar…</p>;
  if (error) return <p className="status error" role="alert">{error}</p>;
  return null;
}

function Tile({ c, onRemove }: { c: Card; onRemove?: () => void }) {
  return (
    <li className="tile">
      <a href={`#/${c.mediaType}/${c.id}`}>
        {c.poster ? <img src={c.poster} alt="" loading="lazy" /> : <div className="no-poster">Sem poster</div>}
        <h3>{c.title}</h3>
      </a>
      <p className="meta">
        <span>{c.year || 's/ data'}, {c.mediaType === 'tv' ? 'série' : 'filme'}</span>
        <span className="score" title="Avaliação média">{c.rating ? c.rating.toFixed(1) : '–'}</span>
      </p>
      {onRemove && <button className="link" onClick={onRemove}>Remover</button>}
    </li>
  );
}

const Grid = ({ items }: { items: Card[] }) => (
  <ul className="grid">{items.map((c) => <Tile key={c.mediaType + c.id} c={c} />)}</ul>
);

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
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | Kind>('all');
  const dq = useDebounced(q.trim());
  const m = hash.match(/^\/(movie|tv)\/(\d+)$/);

  useEffect(() => { setQ(''); window.scrollTo(0, 0); }, [hash]);

  let view;
  if (dq.length >= 2) view = <Results q={dq} type={type} />;
  else if (m) view = <Detail key={hash} kind={m[1] as Kind} id={Number(m[2])} wl={wl} />;
  else if (hash === '/lista') view = <List wl={wl} />;
  else view = <Home />;

  return (
    <>
      <header className="top">
        <a className="brand" href="#/">Fima Movies</a>
        <nav aria-label="Principal">
          <a href="#/" aria-current={hash === '/' ? 'page' : undefined}>Início</a>
          <a href="#/lista" aria-current={hash === '/lista' ? 'page' : undefined}>Quero ver ({wl.list.length})</a>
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
