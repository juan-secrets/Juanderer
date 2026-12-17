import { useEffect } from 'react';

// Names the browser tab after the page: it is also the first thing screen readers announce
export default function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · Juanderer`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
