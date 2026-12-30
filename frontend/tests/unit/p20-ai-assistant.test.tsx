/**
 * P20 — the assistant's reply rendering, interrupted-turn states and the
 * cited-moment link into the lecture player.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AiAssistantPage from '../../src/pages/student/AiAssistantPage';
import { AiReply } from '../../src/components/ai/AiReply';
import { citationHref, transcriptFromRows } from '../../src/components/ai/chat';
import { AiMessage } from '../../src/components/ai/AiMessage';
import { deepLinkSec } from '../../src/pages/student/LecturePlayerPage';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';

const mocks = vi.hoisted(() => ({
  chat: { isPending: false, isError: false, error: null as unknown, mutateAsync: vi.fn() },
}));

vi.mock('../../src/hooks/useResources', () => ({
  useAiChat: () => mocks.chat,
  useAiConfig: () => ({ data: { provider: 'openai', model: 'm' } }),
  useGaps: () => ({ data: [], isPending: false, isError: false, refetch: () => undefined }),
  useAiConversations: () => ({ data: [], isPending: false, isError: false, refetch: () => undefined }),
  useDeleteAiConversation: () => ({ isPending: false, isError: false, error: null, mutateAsync: vi.fn() }),
  fetchAiConversationMessages: vi.fn(),
}));

const STUDENT: AuthUser = {
  id: 'u1', role: 'STUDENT', email: 's@test.dev',
  firstName: 'طالب', lastName: 'تجريبي', avatarInitials: 'تج',
};

const frame = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

/** An SSE response the test drives: push frames, then drop or close. */
function liveStream() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({ start: (c) => { controller = c; } });
  const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
    init?.signal?.addEventListener('abort', () => {
      controller.error(new DOMException('aborted', 'AbortError'));
    });
    return new Response(body, { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return {
    fetchMock,
    push: (s: string) => controller.enqueue(new TextEncoder().encode(s)),
    drop: () => controller.error(new TypeError('network lost')),
  };
}

const sentBody = (fetchMock: ReturnType<typeof liveStream>['fetchMock']) =>
  JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body)) as Record<string, unknown>;

const renderPage = () => render(<MemoryRouter><AiAssistantPage /></MemoryRouter>);
const ask = (text: string) => {
  fireEvent.change(screen.getByLabelText('اكتب سؤالك للمساعد'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'إرسال' }));
};

beforeEach(() => {
  useAuthStore.setState({ user: STUDENT });
  window.HTMLElement.prototype.scrollTo = vi.fn();
  mocks.chat.mutateAsync = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('AiReply', () => {
  it('keeps identifiers, arithmetic and fenced code verbatim', () => {
    const { container } = render(
      <AiReply text={'الحقل `user_id` و final_grade_id و 2*3*4\n```sql\nSELECT * FROM a_b_c;\n```'} />,
    );
    expect(container.textContent).toContain('final_grade_id و 2*3*4');
    expect(container.querySelector('code.ai-code-inline')?.textContent).toBe('user_id');
    expect(container.querySelector('pre')?.textContent).toBe('SELECT * FROM a_b_c;');
  });

  it('renders tables, bold and http links, and no other link scheme', () => {
    const { container } = render(
      <AiReply text={'| أ | ب |\n| --- | --- |\n| **1** | 2 |\n\n[توثيق](https://example.invalid/x) [سيّئ](javascript:alert(1))'} />,
    );
    expect(container.querySelectorAll('td')).toHaveLength(2);
    expect(container.querySelector('td strong')?.textContent).toBe('1');
    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute('href')).toBe('https://example.invalid/x');
  });

  it('a fence whose info line has spaces is still one code block', () => {
    const { container } = render(<AiReply text={'```js title="a b"\nconst a_b = 1;\n```\nبعده'} />);
    expect(container.querySelectorAll('pre')).toHaveLength(1);
    expect(container.querySelector('pre')?.textContent).toBe('const a_b = 1;');
    expect(container.querySelector('.ai-code-lang')?.textContent).toBe('js');
    expect(container.textContent).toContain('بعده');
  });

  it('treats a fence still open mid-stream as code', () => {
    const { container } = render(<AiReply text={'```js\nconst a_b = 1;'} />);
    expect(container.querySelector('pre')?.textContent).toBe('const a_b = 1;');
  });
});

describe('interrupted turns', () => {
  it('a stopped reply is marked incomplete, offers no regenerate, and re-sends once', async () => {
    const stream = liveStream();
    renderPage();
    ask('سؤال');
    await waitFor(() => expect(stream.fetchMock).toHaveBeenCalledTimes(1));
    act(() => stream.push(frame('token', { t: 'نصف جواب' })));
    await screen.findByText('نصف جواب');
    fireEvent.click(screen.getByRole('button', { name: 'إيقاف التوليد' }));
    expect(await screen.findByText('أوقفتَ الردّ قبل اكتماله.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'إعادة توليد' })).toBeNull();
    const again = liveStream();
    fireEvent.click(screen.getByRole('button', { name: 'اسأل مجدّدًا' }));
    await waitFor(() => expect(again.fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('نصف جواب')).toBeNull();
    expect(screen.getAllByText('سؤال')).toHaveLength(1);
    expect(sentBody(stream.fetchMock)).not.toHaveProperty('regenerate');
    expect(sentBody(again.fetchMock)).toMatchObject({ message: 'سؤال', regenerate: true });
  });

  it('a network drop after tokens never re-asks over the JSON fallback', async () => {
    const stream = liveStream();
    const { container } = renderPage();
    ask('سؤال');
    await waitFor(() => expect(stream.fetchMock).toHaveBeenCalledTimes(1));
    act(() => stream.push(frame('token', { t: 'نصف جواب' })));
    await screen.findByText('نصف جواب');
    act(() => stream.drop());
    expect(await screen.findByText('هذا الردّ غير مكتمل.')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('انقطع الردّ قبل اكتماله');
    expect(mocks.chat.mutateAsync).not.toHaveBeenCalled();
    expect(container.querySelector('.ai-stream-cursor')).toBeNull();
    const retry = liveStream();
    fireEvent.click(screen.getByRole('button', { name: 'أعد الإرسال' }));
    await waitFor(() => expect(retry.fetchMock).toHaveBeenCalledTimes(1));
    expect(sentBody(retry.fetchMock)).not.toHaveProperty('regenerate');
  });

  it('an expired token on the stream goes to the JSON transport, which refreshes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    mocks.chat.mutateAsync = vi.fn(async () => ({ conversationId: 'c1', reply: 'جواب بعد التجديد' }));
    renderPage();
    ask('سؤال');
    expect(await screen.findByText('جواب بعد التجديد')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('switching institution aborts the stream and clears the old transcript', async () => {
    useAuthStore.setState({ currentInstitution: { id: 'i1', name: 'أ' } as never });
    const stream = liveStream();
    renderPage();
    ask('سؤال المؤسسة الأولى');
    await waitFor(() => expect(stream.fetchMock).toHaveBeenCalledTimes(1));
    act(() => useAuthStore.setState({ currentInstitution: { id: 'i2', name: 'ب' } as never }));
    expect(screen.queryByText('سؤال المؤسسة الأولى')).toBeNull();
    expect((stream.fetchMock.mock.calls[0]![1] as RequestInit).signal!.aborted).toBe(true);
    useAuthStore.setState({ currentInstitution: null });
  });
});

describe('regenerate and stored history', () => {
  const done = frame('done', { conversationId: 'c1', messageId: 'm1', reply: 'جواب' });

  it('«إعادة توليد» flags the stream request; a new question does not', async () => {
    const first = liveStream();
    renderPage();
    ask('سؤال');
    await waitFor(() => expect(first.fetchMock).toHaveBeenCalledTimes(1));
    act(() => first.push(done));
    const again = liveStream();
    fireEvent.click(await screen.findByRole('button', { name: 'إعادة توليد' }));
    await waitFor(() => expect(again.fetchMock).toHaveBeenCalledTimes(1));
    expect(sentBody(first.fetchMock)).not.toHaveProperty('regenerate');
    expect(sentBody(again.fetchMock)).toMatchObject({ conversationId: 'c1', message: 'سؤال', regenerate: true });
  });

  it('a re-send of a failed «إعادة توليد» keeps the flag', async () => {
    const first = liveStream();
    renderPage();
    ask('سؤال');
    await waitFor(() => expect(first.fetchMock).toHaveBeenCalledTimes(1));
    act(() => first.push(done));
    const again = liveStream();
    fireEvent.click(await screen.findByRole('button', { name: 'إعادة توليد' }));
    await waitFor(() => expect(again.fetchMock).toHaveBeenCalledTimes(1));
    act(() => again.push(frame('token', { t: 'نصف' })));
    await screen.findByText('نصف');
    act(() => again.drop());
    const resend = liveStream();
    fireEvent.click(await screen.findByRole('button', { name: 'أعد الإرسال' }));
    await waitFor(() => expect(resend.fetchMock).toHaveBeenCalledTimes(1));
    expect(sentBody(resend.fetchMock)).toMatchObject({ message: 'سؤال', regenerate: true });
  });

  it('the JSON fallback carries the flag too', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
    mocks.chat.mutateAsync = vi.fn(async () => ({ conversationId: 'c1', reply: 'جواب' }));
    renderPage();
    ask('سؤال');
    fireEvent.click(await screen.findByRole('button', { name: 'إعادة توليد' }));
    await waitFor(() => expect(mocks.chat.mutateAsync).toHaveBeenCalledTimes(2));
    expect(mocks.chat.mutateAsync.mock.calls[0]![0]).not.toHaveProperty('regenerate');
    expect(mocks.chat.mutateAsync.mock.calls[1]![0]).toMatchObject({ regenerate: true });
  });

  it('restores model, sources and rating; older replies stay bare', () => {
    const base = { role: 'ASSISTANT' as const, content: 'جواب', createdAt: '2026-12-30T00:00:00Z' };
    const cite = { index: 1, title: 'مصدر', locator: null, url: null, snippet: '' };
    expect(transcriptFromRows([
      { ...base, id: 'new', model: 'm', citations: [cite], rating: -1 },
      { ...base, id: 'old', model: null, citations: null, rating: null },
    ], '')).toEqual([
      { role: 'bot', text: 'جواب', model: 'm', citations: [cite], messageId: 'new', rating: -1 },
      { role: 'bot', text: 'جواب', messageId: 'old' },
    ]);
    render(<AiMessage msg={{ role: 'bot', text: 'جواب', model: 'stored-model', messageId: 'new', rating: -1 }}
      index={0} greetingOnly={false} isLastAnswer={false} busy={false} copied={false}
      onCopy={vi.fn()} onRate={vi.fn()} onRegenerate={vi.fn()} onRetry={vi.fn()} />);
    expect(screen.getByText('stored-model')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ليس ردًّا مفيدًا' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('cited moments', () => {
  it('maps the stored citation URL onto the player route, for students only', () => {
    expect(citationHref('/student/lectures?lecture=lec1&t=860', 'STUDENT')).toBe('/student/lectures/lec1?t=860');
    expect(citationHref('/student/lectures?lecture=lec1&t=860', 'TEACHER')).toBeNull();
    expect(citationHref('/student/lectures/lec1?t=860', 'STUDENT')).toBe('/student/lectures/lec1?t=860');
    expect(citationHref('/student/lectures/lec1?t=860', 'TEACHER')).toBeNull();
    expect(citationHref('https://example.invalid/a', 'TEACHER')).toBe('https://example.invalid/a');
  });

  it('reads ?t= as whole seconds inside the video, else no deep link', () => {
    expect(deepLinkSec('860', 3600)).toBe(860);
    expect(deepLinkSec('860', 100)).toBe(99);
    expect(deepLinkSec('0', Number.NaN)).toBe(0);
    expect(deepLinkSec('-5', 100)).toBeNull();
    expect(deepLinkSec('1e3', 100)).toBeNull();
    expect(deepLinkSec(null, 100)).toBeNull();
  });
});
