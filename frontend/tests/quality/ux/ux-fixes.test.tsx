/**
 * tests/quality/ux/ux-fixes.test.tsx — pins the Subagent-B UX/a11y fixes
 * (round 2, 2026-12-11 — docs/audits/20261211/SUBAGENT-B-UX-A11Y.md §3).
 *
 * FIX-1 (audit F-1, HIGH): PrintDocHost declared a BLOCKING dialog
 *   (role="dialog" aria-modal="true") without the shared overlay
 *   contract — no initial focus, no Tab containment, no Esc, no focus
 *   restore. It now rides the same useFocusTrap every other portal
 *   overlay uses (Modal/Sheet/CommandPalette/Lightbox/
 *   NotificationDropdown) and registers as overlay kind 'print-doc'.
 *
 * FIX-2 (audit F-2, MEDIUM): the AuthPage demo-accounts panel had no
 *   keyboard dismissal and no landmark semantics. Esc (anywhere, while
 *   the panel is open) and the close button now collapse it and return
 *   focus to the reopen chip; the panel is a named role="region".
 *
 * jsdom (vitest) — the browser-side journeys that need a real layout
 * engine live in tests/quality/ux/keyboard-journeys.quality.ts
 * (Playwright, project 'quality').
 */
import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useState } from 'react';
import { PrintDocHost, usePrintDoc } from '../../../src/components/paper/PrintDocHost';

/* ───────────────────────── FIX-1 — PrintDocHost ───────────────────────── */

function HostProbe() {
  const doc = usePrintDoc();
  return (
    <div>
      <button type="button" onClick={doc.show}>
        افتح المعاينة
      </button>
      <PrintDocHost open={doc.open} onClose={doc.close} onPrint={doc.print} label="كشف الدرجات">
        <p>paper</p>
      </PrintDocHost>
    </div>
  );
}

function TabTrapProbe() {
  /* A controlled open flag so the trap's Tab-cycle branch can be driven
   * without the print pipeline (window.print is not jsdom's friend). */
  const [open, setOpen] = useState(true);
  return (
    <div>
      <PrintDocHost open={open} onClose={() => setOpen(false)} onPrint={() => {}} label="مستند">
        <p>paper</p>
      </PrintDocHost>
    </div>
  );
}

describe('FIX-1 PrintDocHost — the blocking-dialog contract (audit F-1)', () => {
  it('moves focus INTO the dialog on open (initial-focus policy: leading action, not the close X) and restores it on close', async () => {
    const { getByRole } = render(<HostProbe />);
    const opener = getByRole('button', { name: 'افتح المعاينة' });
    opener.focus();
    expect(document.activeElement).toBe(opener);

    fireEvent.click(opener);

    const dialog = await waitFor(() => {
      const el = screen.getByRole('dialog', { name: 'كشف الدرجات' });
      expect(el.contains(document.activeElement)).toBe(true);
      return el;
    });
    // View-only dialog: the surface is a focus seat, and the leading
    // (safe) action — طباعة — is the first Tab stop, never the close X.
    expect(dialog).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).toHaveAccessibleName(/طباعة|مستند/);
    expect(document.activeElement).not.toHaveAccessibleName('إغلاق');

    // Esc dismisses…
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'كشف الدرجات' })).toBeNull();
    });
    // …and focus returns to the invoker (WCAG 2.4.3).
    expect(document.activeElement).toBe(opener);
  });

  it('Esc closes the dialog', async () => {
    render(<TabTrapProbe />);
    expect(screen.getByRole('dialog', { name: 'مستند' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'مستند' })).toBeNull();
    });
  });

  it('Tab cycles INSIDE the dialog — focus never escapes the aria-modal layer (WCAG 2.1.2)', async () => {
    render(<TabTrapProbe />);
    const dialog = screen.getByRole('dialog', { name: 'مستند' });
    const printBtn = screen.getByRole('button', { name: 'طباعة' });
    const closeBtn = screen.getByRole('button', { name: 'إغلاق المعاينة' });

    // Put focus on the LAST control, then Tab forward: the trap must
    // wrap it back to the FIRST control inside the dialog.
    closeBtn.focus();
    expect(dialog.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(printBtn);

    // And Shift+Tab from the FIRST control wraps to the LAST.
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(closeBtn);
  });
});

/* ───────────────────────── FIX-2 — AuthPage demo panel ───────────────────────── */

const loginState = vi.hoisted(() => ({ current: { mutateAsync: vi.fn() } }));

vi.mock('../../../src/hooks/useAuth', () => ({
  useLogin: () => loginState.current,
  useSelectInstitution: () => ({
    mutateAsync: vi.fn(),
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
  }),
}));

import AuthPage from '../../../src/pages/AuthPage';

function renderAuthPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <AuthPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('FIX-2 AuthPage — demo panel dismissal + landmark semantics (audit F-2)', () => {
  it('the open panel is a NAMED region in the accessibility tree', () => {
    renderAuthPage();
    const region = screen.getByRole('region', { name: 'حسابات تجريبية للتجربة السريعة' });
    expect(region).toHaveClass('auth-demo-hint');
  });

  it('Esc collapses the panel and returns focus to the reopen chip', async () => {
    renderAuthPage();
    expect(screen.getByRole('region', { name: 'حسابات تجريبية للتجربة السريعة' })).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'حسابات تجريبية للتجربة السريعة' })).toBeNull();
    });
    const chip = screen.getByRole('button', { name: 'الحسابات التجريبية' });
    expect(document.activeElement).toBe(chip);
  });

  it('the close button ALSO returns focus to the reopen chip (dismiss → keyboard home)', async () => {
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: 'إخفاء لوحة الحسابات التجريبية' }));
    await waitFor(() => {
      const chip = screen.getByRole('button', { name: 'الحسابات التجريبية' });
      expect(document.activeElement).toBe(chip);
    });
  });

  it('Esc does nothing while the panel is closed (no global Esc hijack)', async () => {
    renderAuthPage();
    fireEvent.click(screen.getByRole('button', { name: 'إخفاء لوحة الحسابات التجريبية' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'حسابات تجريبية للتجربة السريعة' })).toBeNull();
    });
    fireEvent.keyDown(document, { key: 'Escape' });
    // The panel stays closed; the form is untouched.
    expect(screen.queryByRole('region', { name: 'حسابات تجريبية للتجربة السريعة' })).toBeNull();
    expect(screen.getByRole('button', { name: 'تسجيل الدخول' })).toBeTruthy();
  });
});
