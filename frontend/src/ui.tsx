import type { Card } from './types';

export function Status({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) return <p className="status">A carregar…</p>;
  if (error) return <p className="status error" role="alert">{error}</p>;
  return null;
}

export function Tile({ c, onRemove }: { c: Card; onRemove?: () => void }) {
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

export const Grid = ({ items }: { items: Card[] }) => (
  <ul className="grid">{items.map((c) => <Tile key={c.mediaType + c.id} c={c} />)}</ul>
);

export function More({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return <button className="more" onClick={onClick} disabled={loading}>{loading ? 'A carregar…' : 'Ver mais'}</button>;
}
