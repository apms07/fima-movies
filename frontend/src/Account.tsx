import { FormEvent, useState } from 'react';
import { api, useAsync } from './api';
import type { Auth } from './auth';
import { Grid, Status } from './ui';

export function AuthPage({ auth }: { auth: Auth }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(false);
  const login = mode === 'login';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (login) await auth.login(email, password, remember);
      else await auth.register(username.trim(), email, password, remember);
      location.hash = '#/perfil';
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth">
      <h2>{login ? 'Entrar' : 'Criar conta'}</h2>
      <form onSubmit={submit}>
        {!login && (
          <label>Nome de utilizador
            <input value={username} onChange={(e) => setUsername(e.target.value)} minLength={3} maxLength={20} autoComplete="nickname" required />
          </label>
        )}
        <label>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label>Password{login ? '' : ' (mínimo 8 caracteres)'}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={login ? 'current-password' : 'new-password'} minLength={login ? undefined : 8} required />
        </label>
         <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Manter sessão iniciada neste computador
        </label>
        {error && <p className="status error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{login ? 'Entrar' : 'Criar conta'}</button>
      </form>
      <p>
        {login ? 'Ainda não tem conta? ' : 'Já tem conta? '}
        <button className="link" onClick={() => { setMode(login ? 'register' : 'login'); setError(''); }}>
          {login ? 'Criar conta' : 'Entrar'}
        </button>
      </p>
    </section>
  );
}

export function Profile({ auth }: { auth: Auth }) {
  const { data, loading, error } = useAsync(() => (auth.user ? api.profile() : Promise.resolve(null)), [auth.user?.id]);
  if (auth.user === undefined) return <Status loading />;
  if (auth.user === null) return <p className="status"><a href="#/entrar">Inicie sessão</a> para ver o seu perfil.</p>;

  return (
    <>
      <Status loading={loading} error={error} />
      {data && (
        <>
          <header className="profile-head">
            <h1>{data.user.username}</h1>
            <dl className="stats">
              <div><dt>Filmes favoritos</dt><dd>{data.stats.favMovies}</dd></div>
              <div><dt>Séries favoritas</dt><dd>{data.stats.favTv}</dd></div>
              <div><dt>Avaliações</dt><dd>{data.stats.rated}</dd></div>
              <div><dt>Nota média dada</dt><dd>{data.stats.average ?? '–'}</dd></div>
            </dl>
          </header>
          <section>
            <h2>Filmes favoritos</h2>
            {data.movies.length ? <Grid items={data.movies} /> : <p className="status">Ainda não marcou nenhum filme como favorito.</p>}
          </section>
          <section>
            <h2>Séries favoritas</h2>
            {data.tv.length ? <Grid items={data.tv} /> : <p className="status">Ainda não marcou nenhuma série como favorita.</p>}
          </section>
          <section>
            <h2>As minhas avaliações</h2>
            {data.ratings.length ? (
              <ol className="my-ratings">
                {data.ratings.map((r) => (
                  <li key={`${r.kind}-${r.id}-${r.season}-${r.episode}`}>
                    <a href={`#/${r.kind === 'movie' ? 'movie' : 'tv'}/${r.id}`}>{r.title}</a>
                    <span className="score" title="A sua nota">{r.score}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="status">Ainda não avaliou nenhum título.</p>}
          </section>
        </>
      )}
    </>
  );
}
