/**
 * r380 — the per-route canonical seat.
 *
 * index.html ships ONE canonical (the landing's SEO seat). Before this
 * seat every SPA route inherited it, so /auth told crawlers it was a
 * duplicate of the homepage — Lighthouse SEO scored 92 on /auth with
 * "Points to the domain's root URL (the homepage)". These tests pin the
 * two behaviours that matter: the canonical follows the displayed
 * pathname (trailing slashes folded), and leaving the route restores
 * the value the document shipped with.
 */
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RouteCanonical } from '../../src/App';

function shipCanonical(href: string): HTMLLinkElement {
  document.head.innerHTML = `<link rel="canonical" href="${href}" />`;
  return document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
}

describe('r380 · RouteCanonical', () => {
  it('makes the canonical self-referential for the displayed route', () => {
    const link = shipCanonical('https://ulara.vercel.app/');
    render(
      <MemoryRouter initialEntries={['/auth']}>
        <RouteCanonical />
      </MemoryRouter>,
    );
    expect(link.href).toBe(`${window.location.origin}/auth`);
  });

  it('folds a trailing slash and leaves the root as the root', () => {
    const link = shipCanonical('https://ulara.vercel.app/');
    const { unmount } = render(
      <MemoryRouter initialEntries={['/colleges/']}>
        <RouteCanonical />
      </MemoryRouter>,
    );
    expect(link.href).toBe(`${window.location.origin}/colleges`);
    unmount();

    render(
      <MemoryRouter initialEntries={['/']}>
        <RouteCanonical />
      </MemoryRouter>,
    );
    expect(link.href).toBe(`${window.location.origin}/`);
  });

  it('restores the shipped canonical when the seat unmounts', () => {
    const link = shipCanonical('https://ulara.vercel.app/');
    const { unmount } = render(
      <MemoryRouter initialEntries={['/auth/login']}>
        <RouteCanonical />
      </MemoryRouter>,
    );
    expect(link.href).toBe(`${window.location.origin}/auth/login`);
    unmount();
    expect(link.href).toBe('https://ulara.vercel.app/');
  });
});
