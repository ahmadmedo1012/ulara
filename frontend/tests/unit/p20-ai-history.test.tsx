/**
 * P20 — the assistant's history past the newest 50: older pages, title
 * search on the server, and a server that does not page.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AiSidebar } from '../../src/components/ai/AiSidebar';
import { useConversationHistory } from '../../src/components/ai/useConversationHistory';
import { api } from '../../src/lib/api';
import type { AiConversation } from '../../src/hooks/resources/ai';

const row = (i: number, title = `محادثة ${i}`): AiConversation => ({
  id: `c${i}`, title, createdAt: new Date(Date.UTC(2026, 0, 1, 0, 1000 - i)).toISOString(),
});
const NEWEST = Array.from({ length: 50 }, (_, i) => row(i));
const page = (data: AiConversation[], nextCursor?: string | null) => ({
  data: { data, ...(nextCursor !== undefined && { meta: { nextCursor } }) },
});

function Harness({ newest }: { newest: AiConversation[] }) {
  const history = useConversationHistory(newest);
  return (
    <>
      <button type="button" onClick={() => history.remove('c0')}>drop</button>
      <button type="button" onClick={() => history.remove('c51')}>drop-last</button>
      <AiSidebar
        conversations={newest} history={history} isPending={false} isError={false}
        refetch={vi.fn()} deleteError={null} deletePending={false} confirmDeleteId={null}
        busy={false} suggestions={[]} showSuggestions={false} onOpen={vi.fn()} onNew={vi.fn()}
        onAskDelete={vi.fn()} onDelete={vi.fn()} onSuggestion={vi.fn()}
      />
    </>
  );
}

const rows = () => document.querySelectorAll('.ai-conv-row');
const type = (value: string) =>
  fireEvent.change(screen.getByLabelText('ابحث في محادثاتك'), { target: { value } });

let get: MockInstance<typeof api.get>;
const params = () => get.mock.calls.map((c) => (c[1] as { params: unknown }).params);

beforeEach(() => {
  get = vi.spyOn(api, 'get');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('older conversations', () => {
  it('walks from the last id held, then by nextCursor, without repeats', async () => {
    get.mockResolvedValueOnce(page([row(49), row(50)], 'c50') as never)
      .mockResolvedValueOnce(page([row(51)], null) as never);
    const view = render(<Harness newest={NEWEST} />);
    fireEvent.click(screen.getByRole('button', { name: 'محادثات أقدم' }));
    await waitFor(() => expect(rows()).toHaveLength(51));
    fireEvent.click(screen.getByRole('button', { name: 'محادثات أقدم' }));
    await waitFor(() => expect(rows()).toHaveLength(52));
    expect(params()).toEqual([{ cursor: 'c49' }, { cursor: 'c50' }]);
    expect(screen.queryByRole('button', { name: 'محادثات أقدم' })).toBeNull();
    // A new chat pushes c49 out of the live list: it stays; a delete leaves.
    view.rerender(<Harness newest={[row(100), ...NEWEST.slice(0, 49)]} />);
    expect(rows()).toHaveLength(53);
    fireEvent.click(screen.getByText('drop'));
    expect(rows()).toHaveLength(52);
  });

  it('after the last row held is deleted, asks from the one before it', async () => {
    get.mockResolvedValueOnce(page([row(50), row(51)], 'c51') as never)
      .mockResolvedValueOnce(page([row(52)], null) as never);
    render(<Harness newest={NEWEST} />);
    fireEvent.click(screen.getByRole('button', { name: 'محادثات أقدم' }));
    await waitFor(() => expect(rows()).toHaveLength(52));
    fireEvent.click(screen.getByText('drop-last'));
    fireEvent.click(screen.getByRole('button', { name: 'محادثات أقدم' }));
    await waitFor(() => expect(rows()).toHaveLength(52));
    expect(params()).toEqual([{ cursor: 'c49' }, { cursor: 'c50' }]);
  });

  it('a server without meta has no further pages', async () => {
    get.mockResolvedValueOnce(page(NEWEST) as never);
    render(<Harness newest={NEWEST} />);
    fireEvent.click(screen.getByRole('button', { name: 'محادثات أقدم' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /أقدم|التحميل/ })).toBeNull());
    expect(rows()).toHaveLength(50);
  });

  it('offers nothing when the newest list is short', () => {
    render(<Harness newest={NEWEST.slice(0, 3)} />);
    expect(screen.queryByRole('button', { name: 'محادثات أقدم' })).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('a failed page is retried from the same place', async () => {
    get.mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(page([row(50)], null) as never);
    render(<Harness newest={NEWEST} />);
    fireEvent.click(screen.getByRole('button', { name: 'محادثات أقدم' }));
    fireEvent.click(await screen.findByRole('button', { name: 'إعادة المحاولة' }));
    await waitFor(() => expect(rows()).toHaveLength(51));
    expect(params()).toEqual([{ cursor: 'c49' }, { cursor: 'c49' }]);
  });
});

describe('server search', () => {
  it('finds an older title, pages the results and never claims «all»', async () => {
    get.mockResolvedValueOnce(page([row(200, 'الأنظمة الموزعة')], 'c200') as never)
      .mockResolvedValueOnce(page([row(300, 'أنظمة التشغيل')], null) as never);
    render(<Harness newest={NEWEST} />);
    type('انظمه');
    expect(screen.getByText('جارٍ البحث…')).toBeTruthy();
    expect(await screen.findByText('الأنظمة الموزعة')).toBeTruthy();
    expect(screen.getByText('البحث ضمن أحدث 500 محادثة.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'نتائج أقدم' }));
    expect(await screen.findByText('أنظمة التشغيل')).toBeTruthy();
    expect(params()).toEqual([{ q: 'انظمه', cursor: '' }, { q: 'انظمه', cursor: 'c200' }]);
    expect(document.body.textContent).not.toContain('كل المحادثات');
    type('');
    expect(rows()).toHaveLength(50);
  });

  it('without meta, keeps the local filter instead of showing unfiltered rows', async () => {
    get.mockResolvedValue(page(NEWEST) as never);
    render(<Harness newest={NEWEST} />);
    type('محادثة 7');
    await waitFor(() => expect(get).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText('جارٍ البحث…')).toBeNull());
    expect(rows()).toHaveLength(1);
    expect(screen.queryByText('البحث ضمن أحدث 500 محادثة.')).toBeNull();
  });
});
