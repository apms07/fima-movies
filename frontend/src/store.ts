import { collection, deleteDoc, doc, getDoc, getDocs, orderBy, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Card, Kind, MyTitle, Profile, RatedKind, RatingRow } from './types';

// Estrutura: users/{uid}/favorites/{kind-id} e users/{uid}/ratings/{kind-id-temporada-episódio}
const uid = () => {
  if (!auth.currentUser) throw new Error('Inicie sessão para continuar');
  return auth.currentUser.uid;
};
const col = (name: 'favorites' | 'ratings') => collection(db, 'users', uid(), name);
// "group" junta a nota do título e as dos seus episódios (tv-1396), para uma só consulta
const groupOf = (kind: RatedKind, id: number) => `${kind === 'episode' ? 'tv' : kind}-${id}`;

export const store = {
  async profile(): Promise<Profile> {
    const [favs, rates] = await Promise.all([
      getDocs(query(col('favorites'), orderBy('createdAt', 'desc'))),
      getDocs(query(col('ratings'), orderBy('updatedAt', 'desc'))),
    ]);
    const cards: Card[] = favs.docs.map((d) => {
      const f = d.data();
      return { id: f.tmdbId, mediaType: f.kind, title: f.title, year: f.year, poster: f.poster, rating: f.rating };
    });
    const ratings: RatingRow[] = rates.docs.map((d) => {
      const r = d.data();
      return { kind: r.kind, id: r.tmdbId, season: r.season, episode: r.episode, score: r.score, title: r.title };
    });
    const movies = cards.filter((c) => c.mediaType === 'movie');
    const tv = cards.filter((c) => c.mediaType === 'tv');
    const u = auth.currentUser!;
    return {
      user: { id: u.uid, username: u.displayName || u.email?.split('@')[0] || 'utilizador' },
      stats: {
        favMovies: movies.length, favTv: tv.length, rated: ratings.length,
        average: ratings.length ? Math.round((ratings.reduce((s, r) => s + r.score, 0) / ratings.length) * 10) / 10 : null,
      },
      movies, tv, ratings: ratings.slice(0, 100),
    };
  },

  async mine(kind: Kind, id: number): Promise<MyTitle> {
    const [fav, rates] = await Promise.all([
      getDoc(doc(col('favorites'), `${kind}-${id}`)),
      getDocs(query(col('ratings'), where('group', '==', `${kind}-${id}`))),
    ]);
    return {
      favorite: fav.exists(),
      ratings: rates.docs.map((d) => ({ season: d.data().season, episode: d.data().episode, score: d.data().score })),
    };
  },

  fav: (c: Card) => setDoc(doc(col('favorites'), `${c.mediaType}-${c.id}`), {
    kind: c.mediaType, tmdbId: c.id, title: c.title, year: c.year, poster: c.poster, rating: c.rating, createdAt: serverTimestamp(),
  }),
  unfav: (kind: Kind, id: number) => deleteDoc(doc(col('favorites'), `${kind}-${id}`)),

  rate: (r: { kind: RatedKind; id: number; season: number; episode: number; score: number; title: string }) =>
    setDoc(doc(col('ratings'), `${r.kind}-${r.id}-${r.season}-${r.episode}`), {
      kind: r.kind, tmdbId: r.id, group: groupOf(r.kind, r.id), season: r.season, episode: r.episode,
      score: r.score, title: r.title, updatedAt: serverTimestamp(),
    }),
  unrate: (kind: RatedKind, id: number, season: number, episode: number) =>
    deleteDoc(doc(col('ratings'), `${kind}-${id}-${season}-${episode}`)),
};