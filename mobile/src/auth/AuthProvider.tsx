import type { User } from 'juanderer-shared';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { api, ApiError } from '../api';
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext';

interface AuthProviderProps {
  children: ReactNode;
}

// Keeps track of the signed-in user for the whole app
export default function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  // A saved session is renewed at launch: the access token only lives in memory
  const resume = useCallback(() => {
    api.resumeSession().then(
      (saved) => {
        setUser(saved);
        setStatus('ready');
      },
      (err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
        setStatus('unreachable');
      },
    );
  }, []);

  useEffect(() => {
    resume();
    // A request found that the session has ended (revoked, or unused for 30 days)
    return api.onSessionEnd(() => setUser(null));
  }, [resume]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      error,
      retry: () => {
        setStatus('loading');
        resume();
      },
      signIn: async (input) => setUser(await api.signIn(input)),
      register: async (input) => setUser(await api.register(input)),
      signOut: async () => {
        try {
          await api.signOut();
        } finally {
          setUser(null);
        }
      },
    }),
    [status, user, error, resume],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
