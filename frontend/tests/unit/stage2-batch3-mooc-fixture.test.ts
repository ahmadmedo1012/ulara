/**
 * stage2-batch3-mooc-fixture.test.ts — Stage 2 batch 3 (2026-12-12).
 *
 * The STUDENT sweep lane failed every /student/mooc cell (14×
 * ERROR_BANNER_MOUNTED + 14× CONSOLE_ERRORS): the r416 hook keeps the
 * server envelope (`{data, meta}`), but the e2e fixture transport
 * served a bare array, so `data.meta` was undefined and the page
 * threw reading `meta.total`. The real route
 * (backend catalog.routes.ts GET /mooc) returns the envelope — this
 * pin keeps the fixture honest.
 */
import { describe, expect, it } from 'vitest';
import { MOOC_COURSES, MOOC_PAYLOAD } from '../e2e/fixtures/api-fixtures';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const transport = readFileSync(path.join(root, 'tests/e2e/fixtures/mock-transport.ts'), 'utf8');
const stripComments = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '');

describe('stage2 batch-3 · mooc fixture envelope', () => {
  it('MOOC_PAYLOAD carries data + meta.total, matching the real route', () => {
    expect(MOOC_PAYLOAD.data).toEqual(MOOC_COURSES);
    expect(MOOC_PAYLOAD.meta).toMatchObject({ page: 1, limit: 50, totalPages: 1 });
    expect(MOOC_PAYLOAD.meta.total).toBe(MOOC_COURSES.length);
  });

  it('the transport serves the envelope on GET /mooc, never the bare array', () => {
    const clean = stripComments(transport);
    expect(clean).toMatch(/path:\s*'\/mooc',\s*json:\s*MOOC_PAYLOAD/);
    expect(clean).not.toMatch(/path:\s*'\/mooc',\s*json:\s*ok\(/);
  });
});
