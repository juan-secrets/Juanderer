import { useEffect, useState } from 'react';
import GlossaryPage from './glossary/GlossaryPage';
import SrdPage from './srd/SrdPage';

// Calls the example service and returns the counter value it answers with
async function fetchCounter(method: 'GET' | 'POST', path: string): Promise<number> {
  const res = await fetch(`/api/example${path}`, { method });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data: { value: number } = await res.json();
  return data.value;
}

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
  return <Home />;
}

function Home() {
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // State is only updated once the response arrives, never synchronously
  function request(method: 'GET' | 'POST', path: string) {
    fetchCounter(method, path).then(
      (value) => {
        setCount(value);
        setError(null);
      },
      (err: Error) => setError(err.message),
    );
  }

  // Loads the current value from the backend when the page opens
  useEffect(() => {
    request('GET', '/counter');
  }, []);

  return (
    <main>
      <h1>juanderer</h1>
      <button onClick={() => request('POST', '/counter/increment')} disabled={count === null}>
        {count ?? '...'}
      </button>
      {error && <p>Error: {error}</p>}
      <p>
        <a href="#/glossary">Open the glossary</a>
      </p>
      <p>
        <a href="#/srd">See the imported SRD</a>
      </p>
    </main>
  );
}
