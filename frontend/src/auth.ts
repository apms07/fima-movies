import { useEffect, useState } from 'react';
import {
  browserLocalPersistence, browserSessionPersistence, createUserWithEmailAndPassword, onAuthStateChanged,
  setPersistence, signInWithEmailAndPassword, signOut, updateProfile, type User as FbUser,
} from 'firebase/auth';
import { auth } from './firebase';
import type { User } from './types';

const toUser = (u: FbUser): User => ({ id: u.uid, username: u.displayName || u.email?.split('@')[0] || 'utilizador' });

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Email ou password incorretos',
  'auth/invalid-email': 'Email inválido',
  'auth/email-already-in-use': 'Já existe uma conta com esse email',
  'auth/weak-password': 'Password demasiado fraca',
  'auth/too-many-requests': 'Demasiadas tentativas. Tente novamente mais tarde',
  'auth/network-request-failed': 'Sem ligação à internet',
  'auth/operation-not-allowed': 'Ative o método Email/Password na consola do Firebase',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Firebase por configurar: preencha frontend/.env',
  'auth/invalid-api-key': 'Firebase por configurar: preencha frontend/.env',
};
const explain = (e: unknown) => new Error(MESSAGES[(e as { code?: string }).code ?? ''] ?? 'Não foi possível concluir o pedido');

// user: undefined = a verificar sessão, null = visitante, objeto = com sessão
export function useAuth() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u ? toUser(u) : null)), []);

  return {
    user,
    // remember = true guarda a sessão no browser; false termina-a ao fechar o separador
    login: async (email: string, password: string, remember: boolean) => {
      try {
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        await signInWithEmailAndPassword(auth, email, password);
      } catch (e) { throw explain(e); }
    },
    register: async (username: string, email: string, password: string, remember: boolean) => {
      try {
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(cred.user, { displayName: username });
        setUser(toUser(cred.user));
      } catch (e) { throw explain(e); }
    },
    logout: () => signOut(auth),
  };
}
export type Auth = ReturnType<typeof useAuth>;