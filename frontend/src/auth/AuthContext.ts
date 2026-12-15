import type { LoginInput, RegisterInput, User } from 'juanderer-shared';
import { createContext, useContext } from 'react';

export interface AuthContextValue {
  // null when signed out, or while the session is being checked
  user: User | null;
  // true until the first answer of GET /api/auth/me
  loading: boolean;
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
