// Plain <a href="/glossary/..."> links (the glossary has many) are followed by React Router
// without reloading the page, as its <Link> would. Old #/ links are redirected to their path.
import { useEffect } from 'react';
import { useNavigate } from 'react-router';

// Links from before the switch to paths used the hash (#/glossary/spells): the path they meant
export function pathFromLegacyHash(hash: string): string | null {
  return /^#\/(glossary|srd)(\/|$)/.test(hash) ? hash.slice(1) : null;
}

// Whether a click on a link can be handled in the page. Left the browser's way: other sites,
// new tabs (Ctrl, Cmd, Shift, middle click), downloads, links to a spot in the page, and /api.
// A React Router <Link> has already handled its click (defaultPrevented).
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

// Once, at the top of the app, inside the router
export function useInAppLinks(): void {
  const navigate = useNavigate();

  useEffect(() => {
    const legacy = pathFromLegacyHash(window.location.hash);
    if (legacy) navigate(legacy, { replace: true });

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
        window.scrollTo(0, 0);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [navigate]);
}
