/**
 * P20 — moving through history: the latest choice wins, long histories say
 * what is left out, and a source without a page can still be read.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AiAssistantPage from '../../src/pages/student/AiAssistantPage';
import { AiMessage } from '../../src/components/ai/AiMessage';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
const CONVS = ['أ', 'ب'].map((t, i) => ({ id: `c${i}`, title: `محادثة ${t}`, createdAt: '2026-12-30T00:00:00Z' }));

vi.mock('../../src/hooks/useResources', () => ({
  useAiChat: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useAiConfig: () => ({ data: { provider: 'local', model: null } }),
  useGaps: () => ({ data: [], isPending: false, isError: false, refetch: () => undefined }),
  useAiConversations: () => ({ data: CONVS, isPending: false, isError: false, refetch: () => undefined }),
  useDeleteAiConversation: () => ({ isPending: false, isError: false, error: null, mutateAsync: vi.fn() }),
  fetchAiConversationMessages: (id: string) => mocks.fetch(id),
}));

const row = (i: number, content: string) => ({
  id: `m${i}`, role: 'USER' as const, content, createdAt: '2026-12-30T00:00:00Z',
});
/** A fetch the test settles by hand, in any order. */
function held() {
  const waiting = new Map<string, (rows: unknown[]) => void>();
  mocks.fetch.mockImplementation((id: string) => new Promise((resolve) => waiting.set(id, resolve)));
  return (id: string, rows: unknown[]) => act(async () => waiting.get(id)!(rows));
}
const open = (title: string) => fireEvent.click(screen.getByRole('button', { name: new RegExp(`فتح محادثة: ${title}`) }));

beforeEach(() => {
  useAuthStore.setState({ user: { id: 'u1', role: 'STUDENT', firstName: 'ط', lastName: 'ت' } as AuthUser });
  window.HTMLElement.prototype.scrollTo = vi.fn();
  mocks.fetch.mockReset();
});
afterEach(cleanup);

describe('history switching', () => {
  it('a slower earlier conversation cannot replace the one chosen after it', async () => {
    const settle = held();
    render(<MemoryRouter><AiAssistantPage /></MemoryRouter>);
    open('محادثة أ');
    open('محادثة ب');
    await settle('c1', [row(1, 'سؤال ب')]);
    await settle('c0', [row(0, 'سؤال أ')]);
    expect(screen.getByText('سؤال ب')).toBeTruthy();
    expect(screen.queryByText('سؤال أ')).toBeNull();
  });

  it('a new conversation drops the load still in flight', async () => {
    const settle = held();
    render(<MemoryRouter><AiAssistantPage /></MemoryRouter>);
    open('محادثة أ');
    fireEvent.click(screen.getByRole('button', { name: 'جديدة' }));
    await settle('c0', [row(0, 'سؤال أ')]);
    expect(screen.queryByText('سؤال أ')).toBeNull();
  });

  it('a history cut at 200 rows says so', async () => {
    const settle = held();
    render(<MemoryRouter><AiAssistantPage /></MemoryRouter>);
    open('محادثة أ');
    await settle('c0', Array.from({ length: 200 }, (_, i) => row(i, `س${i}`)));
    expect(screen.getByText('تظهر آخر 200 رسالة من هذه المحادثة.')).toBeTruthy();
    open('محادثة ب');
    await settle('c1', [row(1, 'قصيرة')]);
    expect(screen.queryByText('تظهر آخر 200 رسالة من هذه المحادثة.')).toBeNull();
  });
});

describe('source opening', () => {
  it('shows the excerpt of a source that has no page, and the moment of one that does', () => {
    render(
      <AiMessage
        msg={{ role: 'bot', text: 'جواب', citations: [
          { index: 1, title: 'وصف المقرر', locator: null, url: null, snippet: 'نصّ المقطع' },
          { index: 2, title: 'محاضرة', locator: '14:20', url: '/student/lectures/l1?t=860', snippet: '' },
        ] }}
        index={0} greetingOnly={false} isLastAnswer={false} busy={false} copied={false}
        onCopy={vi.fn()} onRate={vi.fn()} onRegenerate={vi.fn()} onRetry={vi.fn()}
      />,
    );
    const source = screen.getByText('وصف المقرر').closest('details')!;
    expect(source.open).toBe(false);
    expect(source.textContent).toContain('نصّ المقطع');
    expect(screen.getByRole('link').textContent).toContain('14:20');
  });
});
