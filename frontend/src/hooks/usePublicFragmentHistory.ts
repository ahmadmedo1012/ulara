import { useEffect } from 'react';
import { getLenis } from '../lib/motion/sheetLenis';

export function fragmentId(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return '';
  }
}

/** Restore app-owned same-document history without taking over native fragment clicks. */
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
          // Older browsers: ordinary fragment links have already scrolled
          // by hashchange. Only fill in an unchanged, off-screen jump.
          const bounds = target.getBoundingClientRect();
          if (window.scrollY !== nativeScroll || (bounds.top >= 0 && bounds.top < window.innerHeight)) return;
        }
        const engine = getLenis();
        if (engine) engine.scrollTo(target, { immediate: true });
        else target.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    };
    const navigation = window.navigation;
    if (navigation) {
      const traverse = (event: NavigateEvent) => {
        if (event.navigationType === 'traverse' && event.hashChange && event.destination.sameDocument) {
          restore(new URL(event.destination.url));
        }
      };
      navigation.addEventListener('navigate', traverse);
      return () => {
        navigation.removeEventListener('navigate', traverse);
        cancelAnimationFrame(frame);
      };
    }
    let beforeNativeJump: { url: string; y: number } | undefined;
    const record = () => { beforeNativeJump = { url: window.location.href, y: window.scrollY }; };
    const hashChanged = (event: HashChangeEvent) => {
      const before = beforeNativeJump;
      beforeNativeJump = undefined;
      if (event.newURL !== before?.url) return;
      const from = new URL(event.oldURL);
      const to = new URL(event.newURL);
      if (from.pathname === to.pathname && from.search === to.search) restore(to, before.y);
    };
    window.addEventListener('popstate', record);
    window.addEventListener('hashchange', hashChanged);
    return () => {
      window.removeEventListener('popstate', record);
      window.removeEventListener('hashchange', hashChanged);
      cancelAnimationFrame(frame);
    };
  }, [enabled, targetScope]);
}
