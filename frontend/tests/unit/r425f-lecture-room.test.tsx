/** r425 FS1 — «غرفة الدرس»: one tabbed side panel (المحتوى · النص
 * المكتوب · ملاحظاتي), notes-at-the-playhead persisted per lecture on
 * this device, and the full keyboard map behind «?». */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act as tlAct, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LecturePlayerPage from '../../src/pages/student/LecturePlayerPage';
import { lectureNotesKey } from '../../src/lib/lectureNotes';

const mocks = vi.hoisted(() => ({ lecture: null as Record<string, unknown> | null }));

vi.mock('../../src/hooks/useResources', () => ({
  useLecture: () => ({
    data: mocks.lecture,
    isPending: !mocks.lecture,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useOfferingLectures: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useReportWatch: () => ({ mutate: vi.fn() }),
  useAnswerCheckpoint: () => ({ mutateAsync: vi.fn() }),
  useOfferingFull: () => ({ data: null, isPending: true, isError: false, error: null, refetch: vi.fn() }),
}));

const LECTURE = {
  id: 'lec-fs1',
  offeringId: 'off1',
  title: 'محاضرة الشبكات',
  ordinal: 3,
  durationSec: 600,
  videoUrl: 'https://cdn.example.com/lec1.mp4',
  transcriptUrl: '/api/v1/files/lectures/lec1.vtt',
  createdAt: '2026-01-01T00:00:00.000Z',
  chapters: [
    { id: 'ch1', title: 'مقدمة الشبكات', startSec: 0, endSec: 300, ordinal: 1, conceptId: null, concept: null },
    { id: 'ch2', title: 'طبقات النقل', startSec: 300, endSec: 600, ordinal: 2, conceptId: null, concept: null },
  ],
  checkpoints: [],
  watchEvents: [],
  offering: {
    id: 'off1',
    course: { id: 'c1', name: 'شبكات الحاسوب', code: 'CS301' },
    teacher: { id: 't1', firstName: 'أحمد', lastName: 'الألفي' },
  },
};

function renderPlayer() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/lectures/lec-fs1']}>
        <Routes>
          <Route path="/lectures/:lectureId" element={<LecturePlayerPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nمرحباً بالشبكات\n', { status: 200 })),
  );
  mocks.lecture = { ...LECTURE };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('r425 FS1 — the lecture room', () => {
  it('shows ONE tabbed panel: المحتوى active, النص المكتوب on demand', async () => {
    renderPlayer();
    const outlineTab = await screen.findByRole('tab', { name: /المحتوى/ });
    expect(outlineTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /النص المكتوب/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /ملاحظاتي/ })).toBeInTheDocument();
    expect(screen.getByText('طبقات النقل')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/ابحث في النص/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /النص المكتوب/ }));
    expect(await screen.findByPlaceholderText(/ابحث في النص/)).toBeInTheDocument();
  });

  it('saves a note at the playhead, persists it, and deletes with undo', async () => {
    renderPlayer();
    fireEvent.click(await screen.findByRole('tab', { name: /ملاحظاتي/ }));
    const input = screen.getByLabelText(/ملاحظة عند/);
    fireEvent.change(input, { target: { value: 'راجع تعريف التوجيه' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ عند الوقت الحالي' }));

    expect(await screen.findByText('راجع تعريف التوجيه')).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem(lectureNotesKey('lec-fs1')) ?? 'null') as unknown;
    expect(Array.isArray(stored)).toBe(true);
    expect((stored as Array<{ text: string }>)[0]?.text).toBe('راجع تعريف التوجيه');

    fireEvent.click(screen.getByRole('button', { name: /حذف الملاحظة/ }));
    await waitFor(() => expect(screen.queryByText('راجع تعريف التوجيه')).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(await screen.findByText('راجع تعريف التوجيه')).toBeInTheDocument();
  });

  it('opens the full keyboard map with «?»', async () => {
    renderPlayer();
    await screen.findByRole('tab', { name: /المحتوى/ });
    tlAct(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: '?', code: 'Slash', bubbles: true }));
    });
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /اختصارات لوحة المفاتيح/ })).toBeInTheDocument();
    });
    const dialog = screen.getByRole('dialog', { name: /اختصارات لوحة المفاتيح/ });
    expect(within(dialog).getAllByText(/إرجاع/)[0]).toBeInTheDocument();
    expect(within(dialog).getAllByText(/الفصل السابق/)[0]).toBeInTheDocument();
  });
});
