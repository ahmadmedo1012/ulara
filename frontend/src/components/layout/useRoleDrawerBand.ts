import { useSyncExternalStore } from 'react';

const DRAWER_MEDIA = '(max-width: 920px)';
const media = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia(DRAWER_MEDIA) : null;
const matches = () => media()?.matches ?? false;
function subscribe(onChange: () => void) {
  const query = media();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

export function useRoleDrawerBand() {
  return useSyncExternalStore(subscribe, matches, () => false);
}
