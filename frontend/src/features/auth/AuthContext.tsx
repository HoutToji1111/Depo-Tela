import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, fetchMe, setSessionId, type AuthPayload } from '../../app/client';
import { resetToDashboard } from '../../app/pages';
import type { User } from '../../shared/types';

type AuthContextValue = {
  user: User | null;
  ready: boolean;
  error: string;
  setError: (message: string) => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  async function applyAuth(payload: AuthPayload) {
    if (payload.sessionId) await setSessionId(payload.sessionId);
    setUser(payload.user);
  }

  async function refresh() {
    try {
      const payload = await fetchMe();
      if (payload.sessionId) await setSessionId(payload.sessionId);
      setUser(payload.user);
      return payload.user;
    } catch {
      setUser(null);
      return null;
    }
  }

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      error,
      setError,
      signIn: async (email, password) => {
        setError('');
        const payload = await api<AuthPayload>('/api/auth/login', 'POST', { email, password });
        resetToDashboard();
        await applyAuth(payload);
      },
      signUp: async (fullName, email, password) => {
        setError('');
        const payload = await api<AuthPayload>('/api/auth/register', 'POST', { fullName, email, password });
        resetToDashboard();
        await applyAuth(payload);
      },
      signOut: async () => {
        try {
          await api('/api/auth/logout', 'POST');
        } catch {
          /* leave either way */
        }
        await setSessionId(null);
        resetToDashboard();
        setUser(null);
        setError('');
      },
      refresh,
    }),
    [user, ready, error]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
