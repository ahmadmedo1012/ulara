import { expect, test } from './fixtures/e2e';
import type { Locator, Page } from '@playwright/test';
import { FIXED_NOW_ISO, MY_EXAMS } from './fixtures/api-fixtures';
import { installStatefulApi, statefulOk, themeStorageJson } from './fixtures/mock-transport';

const actionName = 'راجع الرسالة';
const message = 'تعذَّر الاتصال بالخدمة مؤقتًا. تبقى إجابتك في الصفحة.';
const longMessage = 'امتد هذا التنبيه على عدة أسطر للتأكد من إمكانية قراءة الرسالة كاملة داخل اللوحة. '.repeat(16).trim() + ' نهاية رسالة الاختبار.';
const triggerName = 'مراجعة رسائل الاختبار';
const controlSelector = '.toast-action,.toast-close';

test.use({ e2eRole: 'STUDENT', hasTouch: true });

async function start(page: Page, width: number, height: number, theme: 'light' | 'dark', reducedMotion: 'reduce' | 'no-preference') {
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: theme, reducedMotion });
  await page.addInitScript(json => localStorage.setItem('ulara-theme', json), themeStorageJson(theme));
  const template = MY_EXAMS[0]!.id;
  await installStatefulApi(page, [{
    method: 'POST', pattern: `**/api/v1/exams/templates/${template}/start`, fulfill: ({ route }) => statefulOk(route, {
      attemptId: 'feedback-review', durationMin: 15, expiresAt: new Date(Date.parse(FIXED_NOW_ISO) + 900_000).toISOString(),
      title: 'اختبار قصير وعنوان طويل في نمط الهاتف',
      questions: Array.from({ length: 8 }, (_, i) => ({ id: `q${i + 1}`, type: 'SHORT', prompt: `السؤال ${i + 1}`, choices: null, points: 5 })),
    }),
  }, {
    method: 'POST', pattern: '**/api/v1/exams/attempts/feedback-review/answer',
    fulfill: ({ route }) => route.fulfill({ status: 500, json: { message: 'local fixture save failure' } }),
  }]);
  await page.goto(`/student/online-exams/${template}`);
  await page.getByRole('button', { name: 'بدء الاختبار' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await page.getByRole('button', { name: /السؤال 1 من 8/ }).press('End');
  const answer = page.locator('#exam-q-q8 textarea');
  await page.keyboard.press('Tab');
  await expect(answer).toBeFocused();
  await page.keyboard.insertText('إجابة أصلية في صفحة الاختبار');
  await answer.blur();
  await expect(page.locator('.oex-save-warn')).toBeVisible();
  await answer.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(answer).toBeFocused();
  return answer;
}

async function emit(page: Page, body: string, title: string, action?: string) {
  await page.evaluate(async ({ body, title, action }) => {
    // Call the same store as the app, never manufacture cards or AX nodes.
    // Vite exposes the source module; the built entry shares the same API.
    const source = document.querySelector<HTMLScriptElement>('script[type=module][src^="/assets/index-"]')?.getAttribute('src') || '/src/lib/toast.ts';
    type ToastApi = typeof import('../../src/lib/toast').toast;
    const mod = await import(/* @vite-ignore */ source) as Record<string, unknown>;
    const isToast = (value: unknown): value is ToastApi => !!value && typeof value === 'object'
      && ['success', 'error', 'warning', 'info', 'dismiss'].every(key => typeof (value as Record<string, unknown>)[key] === 'function');
    const toast = Object.values(mod).find(isToast);
    if (!toast) throw new Error('Could not find the app toast API');
    toast.error(body, { title, action: action ? { label: action, onClick: () => {
      const root = document.documentElement;
      root.dataset.feedbackActionCount = String(Number(root.dataset.feedbackActionCount ?? '0') + 1);
    } } : undefined });
  }, { body, title, action });
}

const geometry = (answer: Locator) => answer.evaluate(el => {
  const r = el.getBoundingClientRect(), rail = document.querySelector('.oex-bar')!.getBoundingClientRect(), submit = document.querySelector('.oex-submit-bar')!.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, rail: rail.bottom, submit: submit.top, paper: el.closest('.content')!.scrollTop, focused: document.activeElement === el };
});
const frames = (page: Page, count = 10) => page.evaluate(async n => { for (let i = 0; i < n; i++) await new Promise<void>(r => requestAnimationFrame(() => r())); }, count);
const cardControls = (card: Locator) => card.locator(controlSelector).evaluateAll(els => els.map(el => ({ inert: (el as HTMLElement).inert, label: el.getAttribute('aria-label') ?? el.textContent })));
function assertSingleAlert(snapshot: string, body: string) {
  expect(snapshot.match(/- alert\b/g)).toHaveLength(1);
  expect(snapshot.split(body)).toHaveLength(2);
  expect(snapshot).not.toContain('button');
}
async function tapLauncher(page: Page, trigger: Locator) {
  await expect(trigger).toBeVisible();
  const hit = await trigger.evaluate(el => {
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)), width: r.width, height: r.height };
  });
  expect(hit.hit).toBe(true);
  expect(hit.width).toBeGreaterThanOrEqual(44);
  expect(hit.height).toBeGreaterThanOrEqual(44);
  // Locator.tap() may scroll the sticky element into view before pointerdown.
  await page.touchscreen.tap(hit.x, hit.y);
}

async function nativeCardAx(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { root } = await cdp.send('DOM.getDocument');
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    const { node } = await cdp.send('DOM.describeNode', { nodeId });
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const byId = new Map(nodes.map(item => [item.nodeId, item]));
    const card = nodes.find(item => item.backendDOMNodeId === node.backendNodeId);
    expect(card?.role?.value).toBe('alert');
    const subtree = (id: string): typeof nodes => {
      const current = byId.get(id);
      if (!current) return [];
      return [current, ...(current.childIds ?? []).flatMap(subtree)];
    };
    return subtree(card!.nodeId).filter(item => !item.ignored).map(item => ({ role: String(item.role?.value), name: String(item.name?.value ?? '') }));
  } finally { await cdp.detach(); }
}

function assertNativeAlert(ax: Awaited<ReturnType<typeof nativeCardAx>>, token: string, buttons: number) {
  expect(ax.filter(item => item.role === 'alert')).toHaveLength(1);
  expect(ax.filter(item => item.role === 'StaticText' && item.name.includes(token))).toHaveLength(1);
  expect(ax.filter(item => item.role === 'button')).toHaveLength(buttons);
}

async function controlTargets(card: Locator) {
  // Measure after the entrance slide: mid-flight, a 44px control can read 43.99998.
  await card.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
  return card.locator(controlSelector).evaluateAll(els => els.map(el => {
    const r = el.getBoundingClientRect(), p = el.closest('.toast-stack')!.getBoundingClientRect();
    const hits = [5, r.width / 2, r.width - 5].flatMap(x => [5, r.height / 2, r.height - 5].map(y => el.contains(document.elementFromPoint(r.left + x, r.top + y))));
    return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, panelTop: p.top, panelBottom: p.bottom, hits };
  }));
}
function assertTargets(targets: Awaited<ReturnType<typeof controlTargets>>) {
  expect(targets).toHaveLength(2);
  for (const t of targets) {
    expect(t.width).toBeGreaterThanOrEqual(44);
    expect(t.height).toBeGreaterThanOrEqual(44);
    expect(t.top).toBeGreaterThanOrEqual(t.panelTop - .5);
    expect(t.bottom).toBeLessThanOrEqual(t.panelBottom + .5);
    expect(t.hits).toEqual(Array(9).fill(true));
  }
}

for (const { width, theme, motion } of [
  { width: 641, theme: 'dark', motion: 'no-preference' },
  { width: 740, theme: 'light', motion: 'reduce' },
  { width: 641, theme: 'light', motion: 'reduce' },
  { width: 740, theme: 'dark', motion: 'no-preference' },
] as const) {
  test(`${width} ${theme}: review close immediately removes original toast controls, without dismissing the alert`, async ({ page }, info) => {
    const answer = await start(page, width, 244, theme, motion);
    await frames(page);
    const before = await geometry(answer);
    await frames(page);
    expect(await geometry(answer)).toEqual(before);
    expect(before.top - 4).toBeGreaterThanOrEqual(before.rail - .5);
    expect(before.bottom + 4).toBeLessThanOrEqual(before.submit + .5);
    await emit(page, message, 'تنبيه الاتصال', actionName);
    const panel = page.locator('body > .toast-stack');
    const card = panel.locator('.toast');
    const trigger = page.getByRole('button', { name: triggerName });
    await expect(trigger).toBeVisible();
    const arrival = await geometry(answer);
    expect(arrival).toEqual(before);
    const closed = await panel.ariaSnapshot();
    assertSingleAlert(closed, message);
    expect((await cardControls(card)).map(c => c.inert)).toEqual([true, true]);
    expect(await panel.getAttribute('aria-live')).toBe('polite');
    await tapLauncher(page, trigger);
    await expect(panel).toBeFocused();
    const open = await panel.ariaSnapshot();
    const nativeOpen = await nativeCardAx(page, '.toast-stack > .toast');
    assertNativeAlert(nativeOpen, message, 2);
    expect(open).toContain(actionName);
    expect(open).toContain('button "إغلاق"');
    await expect.poll(async () => (await controlTargets(card)).every(t => t.hits.every(Boolean))).toBe(true);
    assertTargets(await controlTargets(card));
    await page.screenshot({ path: info.outputPath('opened.png'), animations: 'disabled' });
    await page.keyboard.press('Tab');
    await expect(card.getByRole('button', { name: actionName })).toBeFocused();
    if (width === 740 && theme === 'dark') await tapLauncher(page, page.getByRole('button', { name: 'إغلاق لوحة الرسائل' }));
    else await page.keyboard.press('Escape');
    const immediate = await panel.ariaSnapshot();
    const nativeImmediate = await nativeCardAx(page, '.toast-stack > .toast');
    assertSingleAlert(immediate, message);
    assertNativeAlert(nativeImmediate, message, 0);
    expect((await cardControls(card)).map(c => c.inert)).toEqual([true, true]);
    expect(await geometry(answer)).toEqual(before);
    await frames(page);
    const settled = await panel.ariaSnapshot();
    expect(settled).toBe(immediate);
    const nativeSettled = await nativeCardAx(page, '.toast-stack > .toast');
    expect(nativeSettled).toEqual(nativeImmediate);
    expect(await geometry(answer)).toEqual(before);
    await expect(card).toHaveCount(1);
    await page.screenshot({ path: info.outputPath('closed.png'), animations: 'disabled' });
    await info.attach('review-ax', { body: JSON.stringify({ closed, open, immediate, settled, nativeOpen, nativeImmediate, nativeSettled, before, arrival, after: await geometry(answer) }), contentType: 'application/json' });
  });
}

async function holdExit(page: Page) {
  // Give the real exit animation room for keyboard + AX inspection.
  // The app still starts/ends the animation and removes its own card.
  await page.addStyleTag({ content: ':root { --motion-duration-short: 1800ms !important; }' });
}
async function fadingProof(page: Page, card: Locator, token: string) {
  const during = await card.evaluate(el => ({ close: (el as HTMLElement).dataset.closing, animations: el.getAnimations().map(a => 'animationName' in a ? a.animationName : ''), opacity: getComputedStyle(el).opacity,
    controls: Array.from(el.querySelectorAll<HTMLElement>('button')).map(b => { b.focus(); const r=b.getBoundingClientRect(); return { inert: b.inert, couldFocus: b === document.activeElement, hit: b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)) }; }),
  }));
  expect(during.close).toBe('true');
  expect(during.animations).toContain('ulara-toast-out');
  expect(Number(during.opacity)).toBeGreaterThan(0);
  expect(during.controls).toHaveLength(2);
  expect(during.controls.every(c => c.inert && !c.couldFocus && !c.hit)).toBe(true);
  const immediate = await card.ariaSnapshot();
  expect(immediate.match(/- alert\b/g)).toHaveLength(1);
  expect(immediate.split(token)).toHaveLength(2);
  expect(immediate).not.toContain('button');
  const nativeImmediate = await nativeCardAx(page, '.toast-stack > .toast[data-closing=true]');
  assertNativeAlert(nativeImmediate, token, 0);
  const observed = await card.getAttribute('data-test-first-fade');
  expect(JSON.parse(observed ?? '[]')).toEqual([[true, 'true'], [true, 'true']]);
  return { during, immediate, nativeImmediate, observed };
}

test('641×244 normal motion: long and multiple cards, real dismiss and real action keep fading controls inert', async ({ page }, info) => {
  const answer = await start(page, 641, 244, 'light', 'no-preference');
  await frames(page);
  const before = await geometry(answer);
  await emit(page, longMessage, 'تنبيه طويل', 'قراءة التفاصيل');
  await emit(page, message, 'تنبيه الاتصال', actionName);
  const stack = page.locator('body > .toast-stack');
  const first = stack.locator('.toast').filter({ hasText: 'تنبيه طويل' });
  const second = stack.locator('.toast').filter({ hasText: 'تنبيه الاتصال' });
  const trigger = page.getByRole('button', { name: triggerName });
  await expect(trigger).toBeVisible();
  await frames(page);
  expect(await geometry(answer)).toEqual(before);
  await tapLauncher(page, trigger);
  await expect(stack).toBeFocused();
  await expect.poll(async () => (await controlTargets(first)).every(t => t.hits.every(Boolean))).toBe(true);
  assertTargets(await controlTargets(first));
  await expect(first.locator('.toast-desc')).toHaveText(longMessage);
  const bottom = await first.locator('.toast-desc').evaluate(el => el.getBoundingClientRect().bottom - el.closest('.toast-stack')!.getBoundingClientRect().bottom);
  expect(bottom).toBeGreaterThan(44);
  // Trusted keyboard and wheel movement scroll only the feedback panel.
  await page.keyboard.press('PageDown');
  await expect.poll(() => stack.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  const endOfLong = () => first.locator('.toast-desc').evaluate(el => {
    const txt = el.lastChild!;
    const range = document.createRange();
    const length = txt.textContent!.length;
    range.setStart(txt, length - 8); range.setEnd(txt, length);
    const r = range.getBoundingClientRect(), p = el.closest('.toast-stack')!.getBoundingClientRect();
    return { line: (r.top + r.bottom) / 2, middle: (p.top + p.bottom) / 2, inBand: r.top >= p.top - .5 && r.bottom <= p.bottom + .5 };
  });
  const panelBounds = (await stack.boundingBox())!;
  await page.mouse.move(panelBounds.x + panelBounds.width / 2, panelBounds.y + panelBounds.height / 2);
  for (let n = 0; n < 5; n++) {
    const line = await endOfLong();
    if (line.inBand) break;
    const prior = await stack.evaluate(el => el.scrollTop);
    await page.mouse.wheel(0, Math.round(line.line - line.middle));
    await expect.poll(() => stack.evaluate(el => el.scrollTop)).not.toBe(prior);
    await frames(page, 3);
  }
  await expect.poll(async () => (await endOfLong()).inBand).toBe(true);
  expect((await geometry(answer)).paper).toBe(before.paper);
  await page.screenshot({ path: info.outputPath('long-ending.png'), animations: 'disabled' });
  await page.keyboard.press('End');
  // Wait for the smooth scroll to finish: the hit probes pass a few px before it stops,
  // and a Home pressed mid-scroll can be lost.
  await expect.poll(() => stack.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1);
  await expect.poll(async () => (await controlTargets(second)).every(t => t.hits.every(Boolean))).toBe(true);
  assertTargets(await controlTargets(second));
  await page.screenshot({ path: info.outputPath('second-card.png'), animations: 'disabled' });
  await page.keyboard.press('Home');
  await expect.poll(async () => (await controlTargets(first)).every(t => t.hits.every(Boolean))).toBe(true);
  await holdExit(page);
  await stack.evaluate(el => {
    const observer = new MutationObserver(entries => {
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        if (card.dataset.closing !== 'true') continue;
        card.dataset.testFirstFade = JSON.stringify(Array.from(card.querySelectorAll<HTMLElement>('button'), b => [b.inert, b.getAttribute('aria-hidden')]));
      }
    });
    observer.observe(el, { subtree: true, attributes: true, attributeFilter: ['data-closing'] });
  });
  await first.getByRole('button', { name: 'إغلاق' }).click();
  const dismiss = await fadingProof(page, first, 'نهاية رسالة الاختبار.');
  await expect(stack).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(second.getByRole('button', { name: actionName })).toBeFocused();
  await expect(first).toHaveAttribute('data-closing', 'true');
  await expect(page.locator('html')).not.toHaveAttribute('data-feedback-action-count');
  await expect(first).toHaveCount(0);
  const dismissed = await stack.ariaSnapshot();
  expect(dismissed).not.toContain('تنبيه طويل');
  expect(dismissed.split(message)).toHaveLength(2);
  await page.keyboard.press('Enter');
  const action = await fadingProof(page, second, message);
  await expect(page.locator('html')).toHaveAttribute('data-feedback-action-count', '1');
  await expect(answer).toBeFocused();
  expect(await geometry(answer)).toEqual(before);
  await page.keyboard.press('Tab');
  expect(await second.locator('button').evaluateAll(els => els.some(el => el === document.activeElement))).toBe(false);
  await expect(second).toHaveAttribute('data-closing', 'true');
  await expect(second).toHaveCount(0);
  const settled = await stack.ariaSnapshot();
  expect(settled).not.toContain(message);
  await expect(trigger).toHaveCount(0);
  await info.attach('fade-ax', { body: JSON.stringify({ dismiss, action, dismissed, settled, before }), contentType: 'application/json' });
});

for (const { width, height, theme } of [
  { width: 740, height: 320, theme: 'dark' },
  { width: 390, height: 844, theme: 'light' },
] as const) {
  test(`${width}×${height}: active exam keeps the original toast seat, live controls and submit`, async ({ page }, info) => {
    const answer = await start(page, width, height, theme, 'reduce');
    if (width === 740) {
      // At this height the existing global rail depends on the warning.
      // Measure only once its compact padded seat has actually settled.
      await expect.poll(() => page.locator('.oex-bar').evaluate(el => el.getBoundingClientRect().height)).toBeLessThan(85);
    }
    await expect.poll(async () => {
      const value = await geometry(answer);
      await frames(page);
      return JSON.stringify(await geometry(answer)) === JSON.stringify(value);
    }).toBe(true);
    const before = await geometry(answer);
    await emit(page, message, 'تنبيه الاتصال', actionName);
    const stack = page.locator('body > .toast-stack');
    await expect(stack.getByRole('button', { name: actionName })).toBeVisible();
    await frames(page);
    await expect(page.getByRole('button', { name: triggerName })).toHaveCount(0);
    expect(await geometry(answer)).toEqual(before);
    const seat = await stack.evaluate(el => ({ top: el.getBoundingClientRect().top, bottom: el.getBoundingClientRect().bottom, submit: document.querySelector('.oex-submit-bar')!.getBoundingClientRect().top }));
    expect(seat.bottom).toBeLessThanOrEqual(seat.submit);
    const ax = await stack.ariaSnapshot();
    expect(ax.split(message)).toHaveLength(2);
    expect(ax).toContain(actionName);
    expect((await cardControls(stack)).map(c => c.inert)).toEqual([false, false]);
    await page.getByRole('button', { name: 'تسليم الاختبار' }).click({ trial: true });
    await page.screenshot({ path: info.outputPath('tall.png'), animations: 'disabled' });
    await info.attach('tall', { body: JSON.stringify({ before, seat, ax }), contentType: 'application/json' });
  });
}

for (const { width, theme } of [{ width: 641, theme: 'dark' }, { width: 740, theme: 'light' }] as const) {
  test(`${width} compact RTL: review launcher leaves every 44px map dot reachable by keyboard and touch`, async ({ page }, info) => {
    const answer = await start(page, width, 244, theme, 'reduce');
    await frames(page);
    await emit(page, message, 'تنبيه الاتصال', actionName);
    await expect(page.getByRole('button', { name: triggerName })).toBeVisible();
    await expect(answer).toBeFocused();
    const map = page.getByRole('navigation', { name: 'خريطة الأسئلة' });
    const visibleDots = () => map.evaluate(el => {
      const view = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll('button')).flatMap((button, index) => {
        const r = button.getBoundingClientRect();
        return r.left >= view.left - .5 && r.right <= view.right + .5 && r.width >= 44 && r.height >= 44 ? [index + 1] : [];
      });
    });
    const dot = (n: number) => map.getByRole('button', { name: new RegExp(`السؤال ${n} من 8`) });
    await dot(8).focus();
    await page.keyboard.press('Home');
    await expect.poll(visibleDots).toContain(1);
    const keyboard = [1];
    for (let n = 1; n < 8; n++) {
      await dot(n).focus();
      await page.keyboard.press('ArrowLeft');
      await expect(dot(n + 1)).toHaveAttribute('aria-current', 'true');
      await expect.poll(visibleDots).toContain(n + 1);
      keyboard.push(n + 1);
    }
    const cdp = await page.context().newCDPSession(page);
    const touched = new Set(await visibleDots());
    try {
      const region = (await map.boundingBox())!;
      const center = region.x + region.width / 2;
      const touchPoint = (x: number) => [{ x: Math.round(x), y: Math.round(region.y + region.height / 2), id: 1 }];
      for (let pass = 0; pass < 36 && touched.size < 8; pass++) {
        const direction = pass < 18 ? -1 : 1;
        const start = center - direction * 20;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoint(start) });
        for (let step = 1; step <= 8; step++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoint(start + direction * step * 5) });
          for (const n of await visibleDots()) touched.add(n);
        }
        await frames(page, 8);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        for (const n of await visibleDots()) touched.add(n);
      }
    } finally { await cdp.detach(); }
    const touch = [...touched].sort((a, b) => a - b);
    expect(touch).toEqual(keyboard);
    await expect(page.getByRole('button', { name: 'تسليم الاختبار' })).toBeVisible();
    await page.screenshot({ path: info.outputPath('launcher-and-map.png'), animations: 'disabled' });
    await info.attach('reachable-map', { body: JSON.stringify({ keyboard, touch }), contentType: 'application/json' });
  });
}
