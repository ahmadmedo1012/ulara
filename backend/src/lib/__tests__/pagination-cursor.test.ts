import { describe, expect, it } from 'vitest';
import { cursorPaginationSchema, idWindow, pageResult, pageWindow } from '../pagination.js';

describe('pageWindow', () => {
  it('without a cursor it is the old skip/take, unchanged', () => {
    expect(pageWindow({ page: 3, limit: 20 })).toEqual({ skip: 40, take: 20 });
  });
  it('an empty cursor starts a walk and reads one look-ahead row', () => {
    expect(pageWindow({ page: 1, limit: 20, cursor: '' })).toEqual({ take: 21 });
  });
  it('a cursor continues after that id', () => {
    expect(pageWindow({ page: 1, limit: 20, cursor: 'abc' })).toEqual({ cursor: { id: 'abc' }, skip: 1, take: 21 });
  });
});

describe('pageResult', () => {
  const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}` }));
  it('offset mode: same rows, same meta, no nextCursor key at all', () => {
    const out = pageResult(rows(5), { page: 2, limit: 5 }, 12);
    expect(out.rows).toHaveLength(5);
    expect(out.meta).toEqual({ page: 2, limit: 5, total: 12, totalPages: 3 });
    expect('nextCursor' in out.meta).toBe(false);
  });
  it('cursor mode with a look-ahead row: trims it and returns the last id', () => {
    const out = pageResult(rows(6), { page: 1, limit: 5, cursor: '' }, 20);
    expect(out.rows.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
    expect((out.meta as { nextCursor: string | null }).nextCursor).toBe('r5');
  });
  it('cursor mode on the last page: nextCursor is null', () => {
    const out = pageResult(rows(3), { page: 1, limit: 5, cursor: 'r9' }, 8);
    expect(out.rows).toHaveLength(3);
    expect((out.meta as { nextCursor: string | null }).nextCursor).toBeNull();
  });
});

describe('cursorPaginationSchema', () => {
  it('keeps the old defaults and accepts an optional cursor', () => {
    expect(cursorPaginationSchema.parse({})).toEqual({ page: 1, limit: 20 });
    expect(cursorPaginationSchema.parse({ cursor: '' })).toMatchObject({ cursor: '' });
    expect(() => cursorPaginationSchema.parse({ cursor: 'x'.repeat(65) })).toThrow();
  });
});

describe('idWindow (derived feeds)', () => {
  const feed = Array.from({ length: 5 }, (_, i) => ({ id: `a${i + 1}` }));
  it('empty cursor starts at the top and names the next page', () => {
    const out = idWindow(feed, { cursor: '', limit: 2 });
    expect(out.rows.map((r) => r.id)).toEqual(['a1', 'a2']);
    expect(out.nextCursor).toBe('a2');
  });
  it('continues after the cursor id and ends with null', () => {
    const out = idWindow(feed, { cursor: 'a4', limit: 2 });
    expect(out.rows.map((r) => r.id)).toEqual(['a5']);
    expect(out.nextCursor).toBeNull();
  });
  it('an exact fit has no next page', () => {
    expect(idWindow(feed, { cursor: 'a3', limit: 2 }).nextCursor).toBeNull();
  });
  it('an unknown cursor id restarts from the top', () => {
    expect(idWindow(feed, { cursor: 'gone', limit: 2 }).rows.map((r) => r.id)).toEqual(['a1', 'a2']);
  });
  it('an empty feed returns an empty page', () => {
    expect(idWindow([], { cursor: '', limit: 5 })).toEqual({ rows: [], nextCursor: null });
  });
});
