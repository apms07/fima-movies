export type Kind = 'movie' | 'tv';

export interface Card {
  id: number;
  mediaType: Kind;
  title: string;
  year: string;
  poster: string | null;
  rating: number;
}

export interface Detail extends Card {
  tagline: string;
  overview: string;
  backdrop: string | null;
  date: string;
  runtime: number | null;
  genres: string[];
  votes: number;
  cast: { name: string; character: string; photo: string | null }[];
  trailer: { key: string; name: string } | null;
  seasons: { number: number; name: string; episodes: number }[];
}

export interface Episode {
  number: number;
  name: string;
  overview: string;
  rating: number;
  votes: number;
  airDate: string | null;
}

export interface User { id: string; username: string }
export type RatedKind = 'movie' | 'tv' | 'episode';
export interface RatingRow { kind: RatedKind; id: number; season: number; episode: number; score: number; title: string }
export interface Profile {
  user: User;
  stats: { favMovies: number; favTv: number; rated: number; average: number | null };
  movies: Card[];
  tv: Card[];
  ratings: RatingRow[];
}
export interface MyTitle { favorite: boolean; ratings: { season: number; episode: number; score: number }[] }
