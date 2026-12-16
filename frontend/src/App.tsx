import { useEffect, useState } from 'react';
import AppFooter from './components/AppFooter';
import AppHeader from './components/AppHeader';
import GlossaryPage from './glossary/GlossaryPage';
import HomePage from './pages/home/HomePage';
import SrdPage from './srd/SrdPage';

// Current hash, for example "#/srd/skills"; updates when it changes
function useHash(): string {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHash();
  if (hash.startsWith('#/glossary')) {
    const [, , category, entry] = hash.split('/');
    return <GlossaryPage category={category || undefined} entry={entry || undefined} />;
  }
  if (hash.startsWith('#/srd')) return <SrdPage category={hash.split('/')[2] || undefined} />;
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {/* No authentication yet: every visitor is a guest */}
      <AppHeader user={null} />
      <HomePage />
      <AppFooter />
    </>
  );
}
