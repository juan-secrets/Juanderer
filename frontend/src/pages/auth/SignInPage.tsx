import { LoginInput } from 'juanderer-shared';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../../auth/AuthContext';
import FormField from '../../components/FormField';
import usePageTitle from '../../hooks/usePageTitle';
import { useAuthForm } from './useAuthForm';
import './AuthPage.css';

// Sign-in form. Once signed in (or if already), the visitor goes to the home page.
export default function SignInPage() {
  usePageTitle('Sign in');
  const { user, signIn } = useAuth();
  const { formRef, fields, alert, pending, onSubmit } = useAuthForm(LoginInput, signIn);

  if (user) return <Navigate to="/" replace />;

  return (
    <main id="main" className="auth-page">
      <section className="auth-card" aria-labelledby="sign-in-title">
        <h1 id="sign-in-title" className="auth-card__title">
          Sign in
        </h1>
        <p className="auth-card__lead">Welcome back! Your table is waiting.</p>
        <form ref={formRef} className="auth-form" noValidate onSubmit={onSubmit}>
          {alert && (
            <p className="auth-form__alert" role="alert" tabIndex={-1}>
              {alert}
            </p>
          )}
          <FormField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            error={fields.email}
          />
          <FormField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            error={fields.password}
          />
          <button className="auth-form__submit" type="submit" aria-disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="auth-card__switch">
          New to Juanderer? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </main>
  );
}
