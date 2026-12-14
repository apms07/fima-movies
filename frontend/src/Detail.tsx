import { useEffect, useState } from 'react';
import { api, useAsync } from './api';
import type { Card, Detail as D, Kind } from './types';
import type { Watchlist } from './watchlist';

function TrailerModal({ trailer, title, onClose }: { trailer: D['trailer']; title: string; onClose: () => void }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Trailer de ${title}`} onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} autoFocus>Fechar</button>
        {trailer ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${trailer.key}?autoplay=1`}
            title={trailer.name}
            allow="autoplay; encrypted-media; fullscreen"
            allowFullScreen
          />
        ) : (
          <p className="no-trailer">Não existe trailer disponível para este título.</p>
        )}
      </div>
    </div>
  );
}

function Episodes({ id, seasons }: { id: number; seasons: D['seasons'] }) {
  const [n, setN] = useState(seasons[0]?.number ?? 1);
  const { data, loading, error } = useAsync(() => api.season(id, n), [id, n]);

  const rated = data?.filter((e) => e.votes > 0) ?? [];
  const ratings = rated.map((e) => e.rating);
  const hi = Math.max(...ratings);
  const lo = Math.min(...ratings);
  const spread = rated.length > 1 && hi !== lo;
  const avg = rated.length ? ratings.reduce((s, r) => s + r, 0) / rated.length : 0;

  return (
    <section className="episodes">
      <div className="ep-head">
        <h2>Episódios</h2>
        <select value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="Temporada">
          {seasons.map((s) => <option key={s.number} value={s.number}>{s.name} ({s.episodes} ep.)</option>)}
        </select>
      </div>
      {rated.length > 0 && (
        <p className="ep-stats">Média da temporada: <strong>{avg.toFixed(1)}</strong>, em {rated.length} episódios avaliados.</p>
      )}
      {loading && <p className="status">A carregar episódios…</p>}
      {error && <p className="status error" role="alert">{error}</p>}
      <ol>
        {data?.map((e) => (
          <li key={e.number}>
            <span className="ep-n">{e.number}</span>
            <div>
              <h3>
                {e.name}
                {spread && e.votes > 0 && e.rating === hi && <span className="tag">Melhor da temporada</span>}
                {spread && e.votes > 0 && e.rating === lo && <span className="tag low">Pior da temporada</span>}
              </h3>
              <p className="ep-sum">{e.overview || 'Sem sinopse disponível.'}</p>
            </div>
            <div className="ep-score" title={`${e.votes} votos`}>
              <strong>{e.votes ? e.rating.toFixed(1) : '–'}</strong>
              <i style={{ width: `${e.rating * 10}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Detail({ kind, id, wl }: { kind: Kind; id: number; wl: Watchlist }) {
  const { data: d, loading, error } = useAsync(() => api.detail(kind, id), [kind, id]);
  const [trailer, setTrailer] = useState(false);

  useEffect(() => {
  if (d) document.title = `${d.title} — Fima Movies`;
  return () => { document.title = 'Fima Movies — filmes e séries'; };
}, [d]);

  if (loading) return <p className="status">A carregar…</p>;
  if (error || !d) return <p className="status error" role="alert">{error}</p>;

  const card: Card = { id: d.id, mediaType: d.mediaType, title: d.title, year: d.year, poster: d.poster, rating: d.rating };
  const saved = wl.has(card);
  const date = d.date ? new Date(d.date).toLocaleDateString('pt-PT', { dateStyle: 'long' }) : 'Por anunciar';

  return (
    <article className="detail">
      <div className="detail-top">
        {d.poster && <img className="poster" src={d.poster} alt={`Poster de ${d.title}`} />}
        <div>
          <h1>{d.title}</h1>
          {d.tagline && <p className="tagline">{d.tagline}</p>}
          <div className="rating">
            <strong>{d.rating.toFixed(1)}</strong>
            <span>em 10, com {d.votes.toLocaleString('pt-PT')} votos</span>
          </div>
          <dl className="facts">
            <dt>{kind === 'tv' ? 'Estreia' : 'Lançamento'}</dt><dd>{date}</dd>
            <dt>{kind === 'tv' ? 'Duração por episódio' : 'Duração'}</dt><dd>{d.runtime ? `${d.runtime} min` : 'n/d'}</dd>
            <dt>Géneros</dt><dd>{d.genres.join(', ') || 'n/d'}</dd>
          </dl>
          <div className="actions">
            <button className="primary" onClick={() => setTrailer(true)}>Ver trailer</button>
            <button onClick={() => wl.toggle(card)} aria-pressed={saved}>{saved ? 'Remover da lista' : 'Adicionar à lista'}</button>
          </div>
          <h2>Sinopse</h2>
          <p className="overview">{d.overview || 'Sem sinopse disponível em português.'}</p>
        </div>
      </div>

      {d.cast.length > 0 && (
        <section>
          <h2>Elenco principal</h2>
          <ul className="cast">
            {d.cast.map((c) => (
              <li key={c.name + c.character}>
                {c.photo ? <img src={c.photo} alt="" loading="lazy" /> : <div className="no-photo" />}
                <strong>{c.name}</strong>
                <span>{c.character}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {kind === 'tv' && d.seasons.length > 0 && <Episodes id={d.id} seasons={d.seasons} />}
      {trailer && <TrailerModal trailer={d.trailer} title={d.title} onClose={() => setTrailer(false)} />}
    </article>
  );
}
