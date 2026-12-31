import type { LoginInput, RegisterInput, User } from 'juanderer-shared';
import { createContext, useContext } from 'react';

// loading: looking for a saved session at launch. unreachable: the server could not be asked.
// ready: the answer is known, user says whether someone is signed in.
export type AuthStatus = 'loading' | 'unreachable' | 'ready';

export interface AuthContextValue {
  status: AuthStatus;
  // null when signed out, and until the status is ready
  user: User | null;
  // Why the server could not be reached, while the status is unreachable
  error: string | null;
  // Looks for the saved session again, after the server was unreachable
  retry: () => void;
  signIn: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

// Who is signed in, and the actions to change it. Only usable inside <AuthProvider>.
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth() must be used inside <AuthProvider>');
  return value;
}
