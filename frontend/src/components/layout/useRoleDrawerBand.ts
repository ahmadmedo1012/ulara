import { useCallback, useSyncExternalStore } from 'react';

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

// The wider short drawer still leaves a usable visible backdrop.
// Very short and narrower drawers retain their existing seats.
const ROUTE_FIRST_MEDIA = '(min-width: 700px) and (320px <= height <= 480px) and (orientation: landscape)';
const routeFirstMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia(ROUTE_FIRST_MEDIA) : null;
const routeFirstMatches = () => routeFirstMedia()?.matches ?? false;
export function useRouteFirstDrawerBand(beforeChange: (matches: boolean) => void) {
  const subscribeRouteFirst = useCallback((onChange: () => void) => {
    const query = routeFirstMedia();
    const update = (event: MediaQueryListEvent) => {
      beforeChange(event.matches);
      onChange();
    };
    query?.addEventListener('change', update);
    return () => query?.removeEventListener('change', update);
  }, [beforeChange]);
  return useSyncExternalStore(subscribeRouteFirst, routeFirstMatches, () => false);
}
