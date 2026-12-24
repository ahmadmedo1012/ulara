/** @vitest-environment node */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const workerSource = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
const routing = JSON.parse(readFileSync(new URL('../../../vercel.json', import.meta.url), 'utf8')) as {
  rewrites: { source: string; destination: string }[];
};
const origin = 'https://ulara.test';
const assetCache = 'ulara-assets-ulara-3';
const shellCache = 'ulara-shell-ulara-3';
const priorCss = '/assets/AppShell-prior.css';
const nextCss = '/assets/AppShell-next.css';
const nextJs = '/assets/index-next.js';
const html = () => new Response('<!doctype html><title>shell</title>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
const css = () => new Response('body {}', { headers: { 'content-type': 'text/css' } });
const js = () => new Response('export {}', { headers: { 'content-type': 'application/javascript; charset=utf-8' } });
const missing = () => new Response('not found', { status: 404 });

function withUrl(response: Response, pathname: string) {
  return Object.defineProperty(response, 'url', { value: origin + pathname });
}

type FetchEvent = { request: { method: string; mode: string; url: string }; respondWith: (response: Promise<Response>) => void };
function worker(fetch: (req: { url: string }, init?: RequestInit) => Promise<Response>) {
  const handlers = new Map<string, (event: FetchEvent | { waitUntil: (done: Promise<void>) => void }) => void>();
  const store = new Map<string, Map<string, Response>>();
  function cache(name: string) {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name)!;
  }
  function key(req: string | { url: string }) {
    return typeof req === 'string' ? req : new URL(req.url).pathname;
  }
  vm.runInNewContext(workerSource, {
    self: {
      location: { origin },
      clients: { claim: async () => {}, matchAll: async () => [] },
      addEventListener: (name: string, handler: (event: FetchEvent | { waitUntil: (done: Promise<void>) => void }) => void) => handlers.set(name, handler),
    },
    fetch,
    Response,
    URL,
    caches: {
      keys: async () => [...store.keys()],
      delete: async (name: string) => store.delete(name),
      open: async (name: string) => ({
        keys: async () => [...cache(name).keys()],
        match: async (req: string | { url: string }) => {
          const response = cache(name).get(key(req));
          return response && Object.defineProperty(response.clone(), 'url', { value: response.url });
        },
        put: async (req: string | { url: string }, res: Response) => { cache(name).set(key(req), res); },
        delete: async (req: string | { url: string }) => cache(name).delete(key(req)),
      }),
    },
  });
  return {
    cache,
    activate() {
      let done: Promise<void> | undefined;
      handlers.get('activate')?.({ waitUntil: (result) => { done = result; } });
      return done;
    },
    request(path: string, mode = 'cors') {
      let result: Promise<Response> | undefined;
      handlers.get('fetch')?.({
        request: { method: 'GET', mode, url: origin + path },
        respondWith: (response) => { result = response; },
      });
      return result;
    },
  };
}

describe('stale hashed assets after a release', () => {
  it('excludes only the asset namespace from the SPA rewrite', () => {
    const fallback = routing.rewrites.find(({ destination }) => destination === '/spa.html');
    expect(fallback).toBe(routing.rewrites.at(-1));
    const match = new RegExp(`^${fallback?.source}$`);
    for (const path of ['/assets', '/assets/', priorCss, nextJs]) expect(match.test(path)).toBe(false);
    for (const path of ['/', '/auth', '/student/map', '/community', '/assets-story']) expect(match.test(path)).toBe(true);
  });

  it('evicts old HTML before retrying, serves typed new chunks offline, and refreshes the cached SPA shell', async () => {
    let offline = false;
    const fetch = vi.fn(async (req: { url: string }, _init?: RequestInit) => {
      if (offline) throw new Error('offline');
      switch (new URL(req.url).pathname) {
        case priorCss: return missing();
        case nextCss: return css();
        case nextJs: return js();
        default: return new Response('<title>new shell</title>', { headers: { 'content-type': 'text/html' } });
      }
    });
    const sw = worker(fetch);
    sw.cache(assetCache).set(priorCss, html());
    sw.cache(shellCache).set('/__ulara_shell__', html());
    expect((await sw.request(priorCss))?.status).toBe(404);
    expect(fetch).toHaveBeenCalledWith(expect.objectContaining({ url: origin + priorCss }), { cache: 'reload' });
    expect(sw.cache(assetCache).has(priorCss)).toBe(false);
    expect(await (await sw.request('/student/map', 'navigate'))?.text()).toContain('new shell');
    expect((await sw.request(nextCss))?.headers.get('content-type')).toBe('text/css');
    expect((await sw.request(nextJs))?.headers.get('content-type')).toContain('javascript');
    offline = true;
    expect(await (await sw.request('/auth', 'navigate'))?.text()).toContain('new shell');
    expect((await sw.request(nextCss))?.status).toBe(200);
    expect((await sw.request(nextJs))?.status).toBe(200);
    expect(sw.request('/api/v1/status')).toBeUndefined();
  });

  it('bypasses cached HTML once and will never store an origin 200 with the wrong MIME', async () => {
    const fetch = vi.fn(async (req: { url: string }, init?: RequestInit) => {
      if (req.url.endsWith(nextCss) && init?.cache === 'reload') return css();
      return html();
    });
    const sw = worker(fetch);
    expect((await sw.request(nextCss))?.headers.get('content-type')).toBe('text/css');
    expect(sw.cache(assetCache).has(nextCss)).toBe(true);
    expect((await sw.request(nextJs))?.status).toBe(502);
    expect(sw.cache(assetCache).has(nextJs)).toBe(false);
    expect(fetch.mock.calls).toHaveLength(4);
  });
});

describe('standalone offline document is not the app shell', () => {
  const shellKey = '/__ulara_shell__';
  const standalone = '/offline.html';
  const staticCache = 'ulara-static-ulara-3';

  it('serves a direct visit to the offline plate without replacing or deleting the warmed shell', async () => {
    let online = true;
    const sw = worker(async () => {
      if (!online) throw new Error('offline');
      return new Response('offline plate over the network', { headers: { 'content-type': 'text/html' } });
    });
    sw.cache(shellCache).set(shellKey, withUrl(html(), '/about'));
    expect(await (await sw.request(`${standalone}?preview=1`, 'navigate'))?.text()).toBe('offline plate over the network');
    expect(sw.cache(shellCache).get(shellKey)?.url).toBe(origin + '/about');
    online = false;
    expect(await (await sw.request('/about', 'navigate'))?.text()).toContain('<title>shell</title>');
    await sw.activate();
    expect(sw.cache(shellCache).get(shellKey)?.url).toBe(origin + '/about');
  });

  it('drops only the old clobbered shell on activate, then falls back to the precached plate', async () => {
    const sw = worker(async () => { throw new Error('offline'); });
    sw.cache(shellCache).set(shellKey, withUrl(html(), `${standalone}?preview=1`));
    sw.cache(shellCache).set('/', withUrl(html(), '/'));
    sw.cache(assetCache).set(nextJs, js());
    sw.cache(staticCache).set(standalone, new Response('original precached offline plate'));
    await sw.activate();
    expect(sw.cache(shellCache).has(shellKey)).toBe(false);
    expect(sw.cache(shellCache).has('/')).toBe(true);
    expect(sw.cache(assetCache).has(nextJs)).toBe(true);
    expect(await (await sw.request('/about', 'navigate'))?.text()).toBe('original precached offline plate');
  });
});
