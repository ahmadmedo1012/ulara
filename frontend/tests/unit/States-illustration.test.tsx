/**
 * EmptyState / ErrorState illustration wiring tests (T089, r280 re-pins).
 *
 * r280: the `illustration` prop points at the mk-ill kit
 * (`components/illustrations`) — pieces render as
 * `[data-mk-ill="<name>"]` inside the `.state-illustration` well. The
 * legacy 012 scenes no longer take part in this contract.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { EmptyState, ErrorState, LoadingState } from '../../src/components/primitives/States';
import { BrandLoader } from '../../src/components/illustrations/BrandLoader';

describe('EmptyState', () => {
  it('renders the Lucide icon when no illustration prop is given', () => {
    render(<EmptyState title="empty" />);
    expect(document.querySelector('.state-icon')).not.toBeNull();
    expect(document.querySelector('.state-illustration')).toBeNull();
  });

  it('renders a kit piece block when illustration is set', () => {
    render(<EmptyState illustration="empty-notifications" title="no notifs" />);
    expect(document.querySelector('.state-icon')).toBeNull();
    expect(document.querySelector('.state-illustration')).not.toBeNull();
    expect(document.querySelector('[data-mk-ill="empty-notifications"]')).not.toBeNull();
  });

  it('mounts the house EmptyStateArt composition for art-* names', () => {
    render(<EmptyState illustration="art-empty" title="nothing" />);
    expect(document.querySelector('.state-icon')).toBeNull();
    expect(document.querySelector('.state-illustration .empty-state-art')).not.toBeNull();
    expect(document.querySelector('.state-illustration')).toHaveAttribute('aria-hidden');
  });

  it('the generic empty-list name mounts the engraved learning plate, not a kit piece', () => {
    render(<EmptyState illustration="empty-list" title="none" />);
    expect(document.querySelector('.state-illustration .empty-state-art')).not.toBeNull();
    expect(document.querySelector('.state-illustration')).toHaveClass('state-illustration--plate');
    expect(document.querySelector('[data-mk-ill="empty-list"]')).toBeNull();
  });

  it('uses the engraved course plate for course-list empty states', () => {
    render(<EmptyState illustration="empty-courses" title="no courses" />);
    expect(document.querySelector('.state-illustration')).toHaveClass('state-illustration--plate');
    expect(document.querySelector('.state-illustration .ink-plate svg')).not.toBeNull();
  });

  it('the kit piece block is decorative (aria-hidden)', () => {
    render(<EmptyState illustration="empty-notifications" title="x" />);
    const block = document.querySelector('.state-illustration');
    expect(block).toHaveAttribute('aria-hidden');
  });

  it('shows the actionable default description when the caller passes none (15-j Batch F)', () => {
    // A description-less EmptyState used to be a dead end — the default
    // now tells the user what to do next.
    render(<EmptyState title="empty" />);
    expect(
      screen.getByText('تعال لاحقاً. أو حدّث الصفحة للتحقق من وجود محتوى جديد.'),
    ).toBeInTheDocument();
  });

  it('an explicit description still wins over the default', () => {
    render(<EmptyState title="x" description="وصف مخصّص" />);
    expect(screen.getByText('وصف مخصّص')).toBeInTheDocument();
    expect(screen.queryByText(/تعال لاحقاً/)).toBeNull();
  });

  it('description="" opts out entirely (nothing renders)', () => {
    render(<EmptyState title="x" description="" />);
    expect(document.querySelector('.state-desc')).toBeNull();
  });
});

describe('ErrorState', () => {
  it('renders the kit offline piece for a network fault when no illustration is given', () => {
    // r280: no caller piece → the branch-picked kit piece. A network
    // fault (no response at all) reads as `offline`.
    render(<ErrorState message="error" error={new Error('Network Error')} />);
    expect(document.querySelector('.state-icon')).toBeNull();
    expect(document.querySelector('.state-illustration')).not.toBeNull();
    expect(document.querySelector('.state-illustration .empty-state-art')).not.toBeNull();
    expect(document.querySelector('[data-mk-ill]')).toBeNull();
  });

  it('renders the kit error-generic piece for an API-answered failure when no illustration is given', () => {
    const error = { response: { status: 500, data: { error: { message: 'boom' } } } };
    render(<ErrorState message="error" error={error} />);
    expect(document.querySelector('.state-illustration .empty-state-art')).not.toBeNull();
  });

  it('renders the caller-overridden kit piece when illustration is set', () => {
    render(<ErrorState illustration="error-generic" message="x" error={new Error('Network Error')} />);
    expect(document.querySelector('.state-icon')).toBeNull();
    expect(document.querySelector('[data-mk-ill="error-generic"]')).not.toBeNull();
  });

  it('still renders the retry button when onRetry is given', () => {
    render(<ErrorState illustration="error-generic" message="x" onRetry={() => {}} />);
    expect(screen.getByRole('button', { name: /إعادة/ })).toBeInTheDocument();
  });

  it('honors onRetry in the 404 branch instead of silently dropping it (P2-18)', () => {
    const onRetry = vi.fn();
    const error = {
      response: { status: 404, data: { error: { message: 'غير موجود' } } },
    };
    render(<ErrorState error={error} onRetry={onRetry} />);
    const retry = screen.getByRole('button', { name: /إعادة/ });
    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('the 404 branch renders the kit not-found piece (r280)', () => {
    const error = { response: { status: 404 } };
    render(<ErrorState error={error} />);
    expect(document.querySelector('[data-mk-ill="not-found"]')).not.toBeNull();
  });

  it('404 without onRetry renders the not-found copy and no retry button', () => {
    const error = { response: { status: 404 } };
    render(<ErrorState error={error} />);
    expect(screen.getByText('العنصر غير موجود')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('403 renders the permission-denied state with the kit forbidden piece, never a retry button', () => {
    const onRetry = vi.fn();
    const error = {
      response: { status: 403, data: { error: { message: 'ممنوع' } } },
    };
    render(<ErrorState error={error} onRetry={onRetry} />);
    // Authorization is not transient — retry cannot fix it, so the
    // affordance stays off even when the caller passes onRetry
    // (the 403 branch's documented contract, audit 11-e P2-18).
    expect(screen.getByText('لا تملك صلاحية الوصول')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.querySelector('[data-mk-ill="forbidden"]')).not.toBeNull();
  });
});

describe('LoadingState — single announcement (r431)', () => {
  it('inline mounts exactly one role=status — the outer house region; BrandLoader rides decorative; label text once', () => {
    const { container } = render(<LoadingState label="جارٍ تحميل المحاضرات…" />);
    const regions = container.querySelectorAll('[role="status"]');
    expect(regions).toHaveLength(1);
    const region = regions[0];
    expect(region).toHaveClass('state-loading');
    expect(region).toHaveAttribute('aria-live', 'polite');
    const loader = container.querySelector('.mk-loader') as HTMLElement;
    expect(loader).not.toBeNull();
    expect(loader).toHaveAttribute('aria-hidden', 'true');
    expect(loader.getAttribute('role')).toBeNull();
    expect(loader.getAttribute('aria-label')).toBeNull();
    expect(screen.getAllByText('جارٍ تحميل المحاضرات…')).toHaveLength(1);
    expect(region).toHaveTextContent('جارٍ تحميل المحاضرات…');
  });

  it('minimal variant carries exactly one role=status with the label as its aria-label (no visible duplicate)', () => {
    render(<LoadingState label="جارٍ التحديث…" variant="minimal" />);
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'جارٍ التحديث…');
    expect(screen.queryByText('جارٍ التحديث…')).toBeNull();
  });

  it('BrandLoader standalone (default) still announces itself — the fix is scoped to the LoadingState composition', () => {
    render(<BrandLoader label="جارٍ تحميل لوحتك…" />);
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'جارٍ تحميل لوحتك…');
    const loader = document.querySelector('.mk-loader') as HTMLElement;
    expect(loader.getAttribute('aria-hidden')).toBeNull();
  });
});

describe('ErrorState — Arabic-first error detail (15-j P0-1, 16-E10)', () => {
  it('renders the API message when it is Arabic', () => {
    const error = {
      response: { status: 400, data: { error: { code: 'BAD_REQUEST', message: 'الصفحة خارج نطاق المستند' } } },
    };
    render(<ErrorState error={error} />);
    expect(screen.getByText('الصفحة خارج نطاق المستند')).toBeInTheDocument();
  });

  it('never renders a Latin-only API message — generic Arabic refusal only, machine code stays off visible copy (r431)', () => {
    const error = {
      response: {
        status: 400,
        data: { error: { code: 'VALIDATION_ERROR', message: 'Validation failed' } },
      },
    };
    render(<ErrorState error={error} />);
    expect(screen.queryByText('Validation failed')).toBeNull();
    expect(screen.queryByText('VALIDATION_ERROR')).toBeNull();
    // Visible copy is honest Arabic only — no machine code (ERR_* or
    // otherwise) in textContent. The code stays reachable for
    // support/diagnostics as a data attribute, not rendered text.
    const desc = screen.getByText('تعذَّر إتمام الطلب، حاول مرة أخرى.').closest('.state-desc')!;
    expect(desc).not.toBeNull();
    expect(desc.textContent).toBe('تعذَّر إتمام الطلب، حاول مرة أخرى.');
    expect(desc.textContent).not.toContain('VALIDATION_ERROR');
    expect(desc.textContent).not.toContain('ERR_');
    expect(desc.querySelector('bdi.font-mono')).toBeNull();
    expect(desc).toHaveAttribute('data-support-code', 'VALIDATION_ERROR');
  });

  it('an API refusal without a code shows the generic refusal alone, with no data-support-code', () => {
    const error = { response: { status: 500, data: { error: { message: 'Internal server error' } } } };
    render(<ErrorState error={error} />);
    const desc = screen.getByText('تعذَّر إتمام الطلب، حاول مرة أخرى.').closest('.state-desc')!;
    expect(desc).toBeInTheDocument();
    expect(desc.textContent).not.toContain('ERR_');
    expect(desc).not.toHaveAttribute('data-support-code');
  });

  it('keeps the connection-advice default for network faults (no response at all)', () => {
    render(<ErrorState error={new Error('Network Error')} />);
    expect(screen.queryByText('Network Error')).toBeNull();
    expect(screen.getByText('حاول مرة أخرى، أو تحقّق من اتصالك بالشبكة.')).toBeInTheDocument();
  });

  it('an Arabic plain-Error message still surfaces (not every Error is English)', () => {
    render(<ErrorState error={new Error('انقطع الاتصال بالخادم')} />);
    expect(screen.getByText('انقطع الاتصال بالخادم')).toBeInTheDocument();
  });
});
