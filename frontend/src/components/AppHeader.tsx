import { Link, NavLink } from 'react-router';
import ProfileMenu from './ProfileMenu';
import './AppHeader.css';

// Main sections of the app. Characters is not built yet.
const NAV_LINKS = [
  { label: 'Play', href: '/play' },
  { label: 'Join a game', href: '/join' },
  { label: 'Dice', href: '/dice' },
  { label: 'Characters', href: '/characters' },
  { label: 'Glossary', href: '/glossary' },
];

// Top bar shared by every page: brand, main navigation, then the profile on the right
export default function AppHeader() {
  return (
    <header className="app-header">
      <Link className="app-header__brand" to="/">
        Juanderer
      </Link>
      <nav className="app-header__nav" aria-label="Main">
        <ul>
          {NAV_LINKS.map((link) => (
            <li key={link.href}>
              {/* Marked as the current page in its whole section: /glossary/spells is in Glossary */}
              <NavLink to={link.href}>{link.label}</NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <ProfileMenu />
    </header>
  );
}
