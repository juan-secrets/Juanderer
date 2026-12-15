import { Route, Routes } from 'react-router';
import AppFooter from './components/AppFooter';
import AppHeader from './components/AppHeader';
import RegisterPage from './pages/auth/RegisterPage';
import SignInPage from './pages/auth/SignInPage';
import HomePage from './pages/home/HomePage';
import NotFoundPage from './pages/not-found/NotFoundPage';

// Layout shared by every page: header and footer around the page of the current address
export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AppHeader />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <AppFooter />
    </>
  );
}
