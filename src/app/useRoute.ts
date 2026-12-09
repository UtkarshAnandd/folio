import { useEffect, useState } from 'react';

export type Route = { name: 'library' } | { name: 'reader'; bookId: string };

function parse(hash: string): Route {
  const match = /^#\/read\/([0-9a-f]{64})$/.exec(hash);
  return match?.[1] ? { name: 'reader', bookId: match[1] } : { name: 'library' };
}

/** Hash routing keeps the browser back button working without a router dependency. */
export function useRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState(() => parse(location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parse(location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return [route, navigate];
}

function navigate(next: Route) {
  location.hash = next.name === 'reader' ? `#/read/${next.bookId}` : '#/';
}
