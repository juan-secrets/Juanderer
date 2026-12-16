import './ProfileMenu.css';

// Minimal shape of the signed-in user: will come from the auth service later
export interface Profile {
  displayName: string;
}

interface ProfileMenuProps {
  // null until authentication exists: the menu then shows the account links
  user: Profile | null;
}

// Signed in: avatar and name. Guest: links to sign in or to create an account
export default function ProfileMenu({ user }: ProfileMenuProps) {
  if (!user) {
    return (
      <div className="profile-menu">
        <a className="profile-menu__sign-in" href="/sign-in">
          Sign in
        </a>
        <a className="profile-menu__register" href="/register">
          Register
        </a>
      </div>
    );
  }

  return (
    <div className="profile-menu">
      <span className="profile-menu__name">{user.displayName}</span>
      <span className="profile-menu__avatar" aria-hidden="true">
        {user.displayName.charAt(0).toUpperCase()}
      </span>
    </div>
  );
}
