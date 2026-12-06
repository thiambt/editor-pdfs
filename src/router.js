import { useEffect, useState } from 'react';

function current() {
  return window.location.hash.replace(/^#\/?/, '');
}

export function navigate(path) {
  window.location.hash = path ? `#/${path}` : '#/';
  window.scrollTo(0, 0);
}

export function useRoute() {
  const [route, setRoute] = useState(current);
  useEffect(() => {
    const on = () => setRoute(current());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
