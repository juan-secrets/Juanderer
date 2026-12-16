import AppFooter from './components/AppFooter';
import AppHeader from './components/AppHeader';
import GlossaryPage from './glossary/GlossaryPage';
import HomePage from './pages/home/HomePage';
import { routeOf, useInAppLinks, usePath } from './router';
import SrdPage from './srd/SrdPage';

export default function App() {
  useInAppLinks();
  const path = usePath();
  const route = routeOf(path);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      {/* No authentication yet: every visitor is a guest */}
      <AppHeader user={null} path={path} />
      {route.page === 'glossary' && <GlossaryPage category={route.category} entry={route.entry} />}
      {route.page === 'srd' && <SrdPage category={route.category} />}
      {route.page === 'home' && <HomePage />}
      <AppFooter />
    </>
  );
}
