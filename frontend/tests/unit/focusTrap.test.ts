/**
 * Unit test — `cycleFocusTrap` (frontend/src/lib/focusTrap.ts), the shared
 * Tab-wrap used by modal surfaces (InstFormDialog, SheetNav burger).
 * L3 accessibility + L7 reliability: the wrap is contract behaviour, so it
 * is pinned here rather than re-derived inside each caller.
 * Skills: test-driven-development, verification-before-completion.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cycleFocusTrap } from '../../src/lib/focusTrap';

function build(ids: string[]): HTMLElement {
  const box = document.createElement('div');
  for (const id of ids) {
    const a = document.createElement('a');
    a.href = '#';
    a.id = id;
    box.appendChild(a);
  }
  document.body.appendChild(box);
  return box;
}

function press(
  box: HTMLElement,
  key: string,
  shiftKey: boolean,
): { prevented: boolean } {
  let prevented = false;
  cycleFocusTrap(box, {
    key,
    shiftKey,
    preventDefault: () => {
      prevented = true;
    },
  });
  return { prevented };
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('cycleFocusTrap', () => {
  it('Tab from the last element wraps focus to the first', () => {
    const box = build(['a', 'b', 'c']);
    (box.lastElementChild as HTMLElement).focus();
    const { prevented } = press(box, 'Tab', false);
    expect(prevented).toBe(true);
    expect(document.activeElement?.id).toBe('a');
  });

  it('Shift+Tab from the first element wraps focus to the last', () => {
    const box = build(['a', 'b', 'c']);
    (box.firstElementChild as HTMLElement).focus();
    const { prevented } = press(box, 'Tab', true);
    expect(prevented).toBe(true);
    expect(document.activeElement?.id).toBe('c');
  });

  it('a middle element is left alone — no preventDefault, no move', () => {
    const box = build(['a', 'b', 'c']);
    (box.children[1] as HTMLElement).focus();
    const { prevented } = press(box, 'Tab', false);
    expect(prevented).toBe(false);
    expect(document.activeElement?.id).toBe('b');
  });

  it('a non-Tab key is a no-op', () => {
    const box = build(['a', 'b']);
    (box.lastElementChild as HTMLElement).focus();
    const { prevented } = press(box, 'Enter', false);
    expect(prevented).toBe(false);
    expect(document.activeElement?.id).toBe('b');
  });

  it('an empty container is a no-op', () => {
    const box = build([]);
    const { prevented } = press(box, 'Tab', false);
    expect(prevented).toBe(false);
  });

  it('a null container is a no-op, never a throw', () => {
    const { prevented } = press(null as unknown as HTMLElement, 'Tab', false);
    expect(prevented).toBe(false);
  });

  it('disabled controls are skipped — focus wraps across enabled ones', () => {
    const box = document.createElement('div');
    const ok = document.createElement('button');
    ok.id = 'ok';
    const off = document.createElement('button');
    off.disabled = true;
    off.id = 'off';
    box.append(ok, off);
    document.body.appendChild(box);
    ok.focus();
    const { prevented } = press(box, 'Tab', false);
    expect(prevented).toBe(true);
    expect(document.activeElement?.id).toBe('ok');
  });
});