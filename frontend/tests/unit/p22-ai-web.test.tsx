/** P22 web assistant: reply blocks, source preview and honesty, history groups, composer. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { formatReplyBlocks } from '../../src/pages/student/aiReplyFormat';
import { AiReply } from '../../src/components/ai/AiReply';
import { AiMessage } from '../../src/components/ai/AiMessage';
import { AiSidebar } from '../../src/components/ai/AiSidebar';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const noop = () => undefined;
const turn = {
  index: 0, greetingOnly: false, isLastAnswer: false, busy: false, copied: false,
  onCopy: noop, onRate: noop, onRegenerate: noop, onRetry: noop,
};

describe('reply blocks', () => {
  it('numbered lists keep the model numbers; quotes and rules are not raw text', () => {
    const { container } = render(<AiReply text={'3. ثالثًا\n4. رابعًا\n\n> اقتباس\n---\n2026. سنة'} />);
    expect([...container.querySelectorAll('ol > li')].map((li) => li.getAttribute('value'))).toEqual(['3', '4']);
    expect(container.querySelector('blockquote')!.textContent).toBe('اقتباس');
    expect(container.querySelector('hr')).not.toBeNull();
    expect(container.textContent).toContain('2026. سنة');
  });

  it('a spaced rule is a rule, not a bullet; bullets and numbers stay separate lists', () => {
    expect(formatReplyBlocks('* * *').map((b) => b.kind)).toEqual(['rule']);
    expect(formatReplyBlocks('- أ\n1. ب\n> ج').map((b) => b.kind)).toEqual(['list', 'ordered', 'quote']);
  });
});

describe('sources', () => {
  const cite = { index: 1, title: 'محاضرة', locator: null, url: 'https://example.invalid/l', snippet: 'نصّ المقتطف' };

  it('a linked source offers its excerpt without replacing the link', () => {
    render(<AiMessage {...turn} msg={{ role: 'bot', text: 'جواب', citations: [cite] }} />);
    expect(screen.getByText('محاضرة').closest('a')).toHaveAttribute('href', cite.url);
    expect(screen.getByText('نصّ المقتطف').closest('details')!.querySelector('summary')).toHaveAttribute('aria-label', 'مقتطف [1]');
  });

  it.each([
    [{ engine: 'openrouter', citations: [] }, true],
    [{ unsourced: true }, true],
    [{ engine: 'local', citations: [] }, false],
    [{ engine: 'openrouter', citations: [cite] }, false],
    [{ engine: 'openrouter' }, false],
    [{ engine: 'openrouter', citations: [], notice: 'رد محلي' }, false],
    [{ engine: 'openrouter', citations: [], streaming: true }, false],
  ])('says there is no course source only when an external answer had none: %o', (extra, shown) => {
    render(<AiMessage {...turn} msg={{ role: 'bot', text: 'جواب', ...extra }} />);
    expect(screen.queryByText('لا مصدر من المقرّرات لهذا الردّ.') !== null).toBe(shown);
  });
});

describe('history groups', () => {
  it('groups by calendar day', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 0, 30) });
    const at = (d: number, h: number) => new Date(2026, 11, d, h).toISOString();
    render(
      <AiSidebar
        conversations={[at(31, 0), at(30, 23), at(27, 9), at(1, 9)].map((createdAt, i) => ({ id: `c${i}`, title: `م${i}`, createdAt }))}
        isPending={false} isError={false} refetch={noop} deleteError={null} deletePending={false}
        confirmDeleteId={null} busy={false} suggestions={[]} showSuggestions={false}
        onOpen={noop} onNew={noop} onAskDelete={noop} onDelete={noop} onSuggestion={noop}
      />,
    );
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['اليوم', 'أمس', 'آخر 7 أيام', 'أقدم']);
  });
});
