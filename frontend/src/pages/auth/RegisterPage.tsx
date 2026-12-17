import { RegisterInput } from 'juanderer-shared';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../../auth/AuthContext';
import FormField from '../../components/FormField';
import usePageTitle from '../../hooks/usePageTitle';
import { useAuthForm } from './useAuthForm';
import './AuthPage.css';

// Account creation. The new account is signed in straight away.
export default function RegisterPage() {
  usePageTitle('Create an account');
  const { user, register } = useAuth();
  const { formRef, fields, alert, pending, onSubmit } = useAuthForm(RegisterInput, register);

  if (user) return <Navigate to="/" replace />;

  return (
    <main id="main" className="auth-page">
      <section className="auth-card" aria-labelledby="register-title">
        <h1 id="register-title" className="auth-card__title">
          Create an account
        </h1>
        <p className="auth-card__lead">Free for Game Masters and players alike.</p>
        <form ref={formRef} className="auth-form" noValidate onSubmit={onSubmit}>
          {alert && (
            <p className="auth-form__alert" role="alert" tabIndex={-1}>
              {alert}
            </p>
          )}
          <FormField
            label="Name"
            name="displayName"
            hint="Shown to the other players at your table."
            autoComplete="nickname"
            maxLength={40}
            error={fields.displayName}
          />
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
            hint="At least 8 characters."
            autoComplete="new-password"
            error={fields.password}
          />
          <button className="auth-form__submit" type="submit" aria-disabled={pending}>
            {pending ? 'Creating your account…' : 'Create my account'}
          </button>
        </form>
        <p className="auth-card__switch">
          Already have an account? <Link to="/sign-in">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
