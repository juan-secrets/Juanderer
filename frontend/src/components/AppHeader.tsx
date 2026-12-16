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
  // Current path, to show which section is open
  path: string;
}

// The section a path belongs to: /glossary/spells is in Glossary
function isCurrent(href: string, path: string): boolean {
  return path === href || path.startsWith(`${href}/`);
}

// Top bar shared by every page: brand, main navigation, then the profile on the right
export default function AppHeader({ user, path }: AppHeaderProps) {
  return (
    <header className="app-header">
      <a className="app-header__brand" href="/">
        Juanderer
      </a>
      <nav className="app-header__nav" aria-label="Main">
        <ul>
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} aria-current={isCurrent(link.href, path) ? 'page' : undefined}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <ProfileMenu user={user} />
    </header>
  );
}
