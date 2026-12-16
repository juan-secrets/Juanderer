// Client-side navigation with real paths: /glossary/spells/fireball rather than #/glossary/...
// Links stay plain <a href="/...">: a click on one is handled here without reloading the page.
// The dev server answers every unknown path with index.html, so a reload or a shared link works.
import { useEffect, useSyncExternalStore } from 'react';

export type Route =
  | { page: 'home' }
  | { page: 'glossary'; category?: string; entry?: string }
  // Developer view of the raw import
  | { page: 'srd'; category?: string };

// The page a path shows. Paths without a page yet (/play, /characters...) show the home page.
export function routeOf(path: string): Route {
  const [section, category, entry] = path
    .split('/')
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));
  if (section === 'glossary') return { page: 'glossary', category, entry };
  if (section === 'srd') return { page: 'srd', category };
  return { page: 'home' };
}

// Links from before the switch to paths used the hash (#/glossary/spells): the path they meant
export function pathFromLegacyHash(hash: string): string | null {
  return /^#\/(glossary|srd)(\/|$)/.test(hash) ? hash.slice(1) : null;
}

// Whether a click on a link can be handled in the page. Left the browser's way: other sites,
// new tabs (Ctrl, Cmd, Shift, middle click), downloads, links to a spot in the page, and /api.
export function isInAppClick(
  link: { href: string; target: string; hasDownload: boolean },
  click: { button: number; modifier: boolean; defaultPrevented: boolean },
  page: { origin: string; path: string },
): boolean {
  if (click.defaultPrevented || click.button !== 0 || click.modifier) return false;
  if (link.hasDownload || (link.target !== '' && link.target !== '_self')) return false;
  const url = new URL(link.href, page.origin);
  if (url.origin !== page.origin || url.pathname.startsWith('/api/')) return false;
  // "#main" (skip link) and other anchors in the same page
  return !(url.hash && url.pathname === page.path);
}

const NAVIGATE = 'juanderer:navigate';

export function navigate(path: string, replace = false): void {
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  window.dispatchEvent(new Event(NAVIGATE));
  if (!replace) window.scrollTo(0, 0);
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAVIGATE, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAVIGATE, onChange);
  };
}

// Current path; the component re-renders when it changes
export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

// Once, at the top of the app: handles link clicks and redirects old #/ links
export function useInAppLinks(): void {
  useEffect(() => {
    const legacy = pathFromLegacyHash(window.location.hash);
    if (legacy) navigate(legacy, true);

    const onClick = (event: MouseEvent) => {
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const inApp = isInAppClick(
        { href: anchor.href, target: anchor.target, hasDownload: anchor.hasAttribute('download') },
        {
          button: event.button,
          modifier: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
          defaultPrevented: event.defaultPrevented,
        },
        { origin: window.location.origin, path: window.location.pathname },
      );
      if (!inApp) return;
      event.preventDefault();
      const url = new URL(anchor.href);
      if (url.pathname + url.search !== window.location.pathname + window.location.search) {
        navigate(url.pathname + url.search);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}
