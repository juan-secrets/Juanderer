import AppFooter from './components/AppFooter';
import AppHeader from './components/AppHeader';
import HomePage from './pages/home/HomePage';

export default function App() {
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
