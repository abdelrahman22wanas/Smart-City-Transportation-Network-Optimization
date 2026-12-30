import { useSyncExternalStore } from 'react';

const subscribe = (onChange) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/** The section named in the URL (#/route), or the first one. */
export function useHashRoute(ids) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const id = hash.replace(/^#\//, '');
  return ids.includes(id) ? id : ids[0];
}
