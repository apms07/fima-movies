import type { Card } from './types';

export function Status({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) return <p className="status">A carregar…</p>;
  if (error) return <p className="status error" role="alert">{error}</p>;
  return null;
}

export function Tile({ c, rank, onRemove }: { c: Card; rank?: number; onRemove?: () => void }) {
  return (
    <li className="tile">
      <a href={`#/${c.mediaType}/${c.id}`}>
        <div className="poster-wrap">
          {c.poster ? <img src={c.poster} alt="" loading="lazy" /> : <div className="no-poster">Sem poster</div>}
          <span className="score" title="Avaliação média">{c.rating ? c.rating.toFixed(1) : '–'}</span>
          {rank && <span className="rank" aria-label={`Posição ${rank}`}>{rank}</span>}
        </div>
        <h3>{c.title}</h3>
      </a>
      <p className="meta">{c.year || 's/ data'}, {c.mediaType === 'tv' ? 'série' : 'filme'}</p>
      {onRemove && <button className="link" onClick={onRemove}>Remover</button>}
    </li>
  );
}

export const Grid = ({ items }: { items: Card[] }) => (
  <ul className="grid">{items.map((c) => <Tile key={c.mediaType + c.id} c={c} />)}</ul>
);

export function More({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return <button className="more" onClick={onClick} disabled={loading}>{loading ? 'A carregar…' : 'Ver mais'}</button>;
}