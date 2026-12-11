import ProfileMenu, { type Profile } from './ProfileMenu';
import './AppHeader.css';

// Main sections of the app: the routes do not exist yet
const NAV_LINKS = [
  { label: 'Play', href: '/play' },
  { label: 'Join a game', href: '/join' },
  { label: 'Characters', href: '/characters' },
  { label: 'Glossary', href: '/glossary' },
];

interface AppHeaderProps {
  user: Profile | null;
}

// Top bar shared by every page: brand, main navigation, then the profile on the right
export default function AppHeader({ user }: AppHeaderProps) {
  return (
    <header className="app-header">
      <a className="app-header__brand" href="/">
        Juanderer
      </a>
      <nav className="app-header__nav" aria-label="Main">
        <ul>
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
      </nav>
      <ProfileMenu user={user} />
    </header>
  );
}
