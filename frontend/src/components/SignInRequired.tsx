import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import './SignInRequired.css';

interface SignInRequiredProps {
  // Why the page needs an account: "Sign in to see your campaigns."
  reason: string;
  children: ReactNode;
}

// Shows the page to signed-in users only. Others get links to sign in or to create an account.
export default function SignInRequired({ reason, children }: SignInRequiredProps) {
  const { user, loading } = useAuth();

  // Empty while the session is checked, so a returning user does not see the message flash
  if (loading) return <main id="main" className="sign-in-required" aria-busy="true" />;

  if (!user) {
    return (
      <main id="main" className="sign-in-required">
        <h1 className="sign-in-required__title">Sign in first</h1>
        <p>{reason}</p>
        <p className="sign-in-required__links">
          <Link to="/sign-in">Sign in</Link> or <Link to="/register">create an account</Link>
        </p>
      </main>
    );
  }

  return children;
}
