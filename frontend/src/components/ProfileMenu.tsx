import { Link, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import './ProfileMenu.css';

// Signed in: name, avatar and sign out. Guest: links to sign in or to create an account
export default function ProfileMenu() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();

  // Empty while the session is checked, so a returning user does not see the guest links flash
  if (loading) return <div className="profile-menu" />;

  if (!user) {
    return (
      <div className="profile-menu">
        <Link className="profile-menu__sign-in" to="/sign-in">
          Sign in
        </Link>
        <Link className="profile-menu__register" to="/register">
          Register
        </Link>
      </div>
    );
  }

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  return (
    <div className="profile-menu">
      <span className="profile-menu__name">{user.displayName}</span>
      <span className="profile-menu__avatar" aria-hidden="true">
        {user.displayName.charAt(0).toUpperCase()}
      </span>
      <button className="profile-menu__sign-out" type="button" onClick={handleSignOut}>
        Sign out
      </button>
    </div>
  );
}
