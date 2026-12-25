import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repo = new URL('../../../', import.meta.url);
const dist = resolve(process.env.P10_DIST ?? fileURLToPath(new URL('frontend/dist/', repo)));
const { rewrites } = JSON.parse(readFileSync(new URL('vercel.json', repo), 'utf8'));

test('canonical registration and the legacy alias pick the same preload document before the catch-all', () => {
  const fallback = rewrites.findIndex((rewrite) => rewrite.destination === '/spa.html');
  assert.ok(fallback >= 0, 'SPA fallback still exists');
  const routes = ['/auth/register', '/register'];
  for (const route of routes) {
    const at = rewrites.findIndex((rewrite) => rewrite.source === route);
    assert.ok(at >= 0 && at < fallback, `${route} must match before the fallback`);
    assert.equal(rewrites[at].destination, '/register.html');
  }
  const register = readFileSync(resolve(dist, 'register.html'), 'utf8');
  const spa = readFileSync(resolve(dist, 'spa.html'), 'utf8');
  for (const asset of [/RegisterPage-[^"/]+\.js/, /RegisterPage-[^"/]+\.css/]) {
    const matches = (html) => [...html.matchAll(/<link[^>]+>/g)].filter(([link]) => asset.test(link));
    assert.equal(matches(register).length, 1, `${asset} is seated once in the registration document`);
    assert.equal(matches(spa).length, 0, `${asset} stays out of unrelated SPA loads`);
  }
  assert.match(register, /<link[^>]+rel="modulepreload"[^>]+RegisterPage-[^"/]+\.js/);
  assert.ok([...register.matchAll(/<link[^>]+>/g)].some(([link]) =>
    link.includes('as="style"') && /RegisterPage-[^"/]+\.css/.test(link)), 'registration CSS is preloaded');
  const canonical = [...register.matchAll(/<link[^>]+>/g)].find(([link]) => link.includes('rel="canonical"'))?.[0];
  assert.match(canonical ?? '', /href="https:\/\/ulara\.vercel\.app\/auth\/register"/);
});
