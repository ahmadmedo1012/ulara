/**
 * The route mark (the brand U drawing over the page) belongs to the public
 * pages. A signed-in session moves between app screens with no mark, so
 * navigation inside the app stays instant. Reduced motion and the hermetic
 * opt-out still win for guests.
 */
import { act, render } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RouteMark, routeMarkAllowed } from '../../src/components/overlays/RouteMark';
import { AUTH_PERSISTENCE_KEY, loaderOrchestrator } from '../../src/lib/loaderOrchestrator';

let go: (to: string) => void = () => undefined;
function Nav() {
  const nav = useNavigate();
  go = (to) => nav(to);
  return null;
}

function mount() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Nav />
      <RouteMark />
    </MemoryRouter>,
  );
}

function signIn() {
  localStorage.setItem(
    AUTH_PERSISTENCE_KEY,
    JSON.stringify({ state: { user: { id: 'u1' }, accessToken: 'tok' } }),
  );
}

beforeEach(() => {
  // boot is over: the splash no longer owns the screen
  loaderOrchestrator.markHydrating();
  loaderOrchestrator.markReady();
  loaderOrchestrator.splashExited();
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('RouteMark is public-only', () => {
  it('a guest gets the mark on a page change', () => {
    const { container } = mount();
    act(() => go('/colleges'));
    expect(container.querySelector('.mdk-route-mark')).not.toBeNull();
  });

  it('a signed-in session never gets the mark between app pages', () => {
    signIn();
    const { container } = mount();
    act(() => go('/student/courses'));
    expect(container.querySelector('.mdk-route-mark')).toBeNull();
    act(() => go('/student/settings'));
    expect(container.querySelector('.mdk-route-mark')).toBeNull();
  });

  it('routeMarkAllowed: guest yes, signed-in no, hermetic opt-out no', () => {
    expect(routeMarkAllowed()).toBe(true);
    sessionStorage.setItem('ulara-intro-skip', '1');
    expect(routeMarkAllowed()).toBe(false);
    sessionStorage.clear();
    signIn();
    expect(routeMarkAllowed()).toBe(false);
  });
});
