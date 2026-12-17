import { Link } from 'react-router';
import usePageTitle from '../../hooks/usePageTitle';
import './NotFoundPage.css';

// Any address the app does not know, including the sections that are not built yet
export default function NotFoundPage() {
  usePageTitle('Page not found');

  return (
    <main id="main" className="not-found">
      <h1 className="not-found__title">This page does not exist (yet)</h1>
      <p>The path you followed leads nowhere. Maybe it is still being drawn on the map.</p>
      <Link className="not-found__link" to="/">
        Back to the home page
      </Link>
    </main>
  );
}
