import { renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { usePublicFragmentHistory } from '../hooks/usePublicFragmentHistory';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
});

/** A followed link whose address changes while the browser leaves the page where it was. */
function follow(targetTop: number) {
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => { run(0); return 1; });
  const navigation = new EventTarget();
  vi.stubGlobal('navigation', navigation);
  document.body.innerHTML = '<main><section id="calculator"></section></main>';
  const target = document.getElementById('calculator')!;
  target.getBoundingClientRect = () => ({ top: targetTop }) as DOMRect;
  target.scrollIntoView = vi.fn();
  renderHook(() => usePublicFragmentHistory(true, 'main'));
  const from = window.location.href;
  const to = new URL('#calculator', from).href;
  navigation.dispatchEvent(Object.assign(new Event('navigate'), {
    navigationType: 'push', hashChange: true, destination: { url: to, sameDocument: true },
  }));
  window.history.replaceState(null, '', to);
  window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: from, newURL: to }));
  return target.scrollIntoView;
}

test('a followed section link that leaves the page where it was still arrives', () => {
  expect(follow(-19_000)).toHaveBeenCalledOnce();
});

test('a jump the browser already made is left alone', () => {
  expect(follow(100)).not.toHaveBeenCalled();
});
