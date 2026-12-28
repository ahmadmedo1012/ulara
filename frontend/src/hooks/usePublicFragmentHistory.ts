import { useEffect } from 'react';
import { getLenis } from '../lib/motion/sheetLenis';

export function fragmentId(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return '';
  }
}

/** Restore app-owned same-document history; native fragment clicks are only filled in when they do nothing. */
export function usePublicFragmentHistory(enabled: boolean, targetScope: string) {
  useEffect(() => {
    if (!enabled) return undefined;
    let frame = 0;
    const restore = (url: URL, nativeScroll?: number) => {
      cancelAnimationFrame(frame);
      const id = fragmentId(url.hash);
      if (!id) return;
      frame = requestAnimationFrame(() => {
        if (window.location.href !== url.href) return;
        const target = document.getElementById(id);
        if (!target?.closest(targetScope)) return;
        if (nativeScroll !== undefined) {
          // Ordinary fragment links have already scrolled by hashchange. Only fill in an unchanged, off-screen jump.
          const bounds = target.getBoundingClientRect();
          if (window.scrollY !== nativeScroll || (bounds.top >= 0 && bounds.top < window.innerHeight)) return;
        }
        const engine = getLenis();
        if (engine) engine.scrollTo(target, { immediate: true });
        else target.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    };
    let beforeNativeJump: { url: string; y: number } | undefined;
    const record = (url: string) => { beforeNativeJump = { url, y: window.scrollY }; };
    const hashChanged = (event: HashChangeEvent) => {
      const before = beforeNativeJump;
      beforeNativeJump = undefined;
      if (event.newURL !== before?.url) return;
      const from = new URL(event.oldURL);
      const to = new URL(event.newURL);
      if (from.pathname === to.pathname && from.search === to.search) restore(to, before.y);
    };
    const navigation = window.navigation;
    const navigate = (event: NavigateEvent) => {
      if (!event.hashChange || !event.destination.sameDocument) return;
      if (event.navigationType === 'traverse') restore(new URL(event.destination.url));
      // Chrome can drop the jump for a followed link on a tall page: the address
      // changes and the page stays put. Fill that in once the address has changed.
      else record(event.destination.url);
    };
    const popped = () => record(window.location.href);
    if (navigation) navigation.addEventListener('navigate', navigate);
    else window.addEventListener('popstate', popped);
    window.addEventListener('hashchange', hashChanged);
    return () => {
      navigation?.removeEventListener('navigate', navigate);
      window.removeEventListener('popstate', popped);
      window.removeEventListener('hashchange', hashChanged);
      cancelAnimationFrame(frame);
    };
  }, [enabled, targetScope]);
}
