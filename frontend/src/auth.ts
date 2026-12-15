import { useEffect, useState } from 'react';
import { api } from './api';
import type { User } from './types';

// user: undefined = a verificar sessão, null = visitante, objeto = com sessão
export function useAuth() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => { api.me().then((r) => setUser(r.user)).catch(() => setUser(null)); }, []);
  return {
    user,
    login: async (u: string, p: string) => setUser((await api.login(u, p)).user),
    register: async (u: string, p: string) => setUser((await api.register(u, p)).user),
    logout: async () => { await api.logout(); setUser(null); },
  };
}
export type Auth = ReturnType<typeof useAuth>;
