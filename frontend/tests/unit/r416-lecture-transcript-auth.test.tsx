/**
 * r416 (role-workspaces audit) — the lecture transcript fetch carries
 * the Authorization header.
 *
 * The transcript serving path (`transcriptUrl`, minted by the backend's
 * `transcriptServingPathFor`) sits behind `files.routes`'s
 * `router.use(authMiddleware)` — Bearer-header-only auth (the same
 * contract the pagehide watch flush and PdfViewer's httpHeaders already
 * follow). The bare `fetch(url)` 401'd on every real teacher-uploaded
 * transcript: the panel lived on its permanent error state and the retry
 * could never succeed. This suite pins the header on the request (and
 * the header-less shape only when no token exists).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act as tlAct, render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LecturePlayerPage from '../../src/pages/student/LecturePlayerPage';
import { useAuthStore } from '../../src/stores/auth.store';

const mocks = vi.hoisted(() => ({
  lecture: null as Record<string, unknown> | null,
  fetchSpy: vi.fn(),
}));

vi.mock('../../src/hooks/useResources', () => ({
  useLecture: () => ({
    data: mocks.lecture,
    isPending: !mocks.lecture,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useOfferingLectures: () => ({
    data: [
      { id: 'lec0', ordinal: 2, title: 'المحاضرة السابقة' },
      { id: 'lec1', ordinal: 3, title: 'محاضرة الشبكات' },
      { id: 'lec2', ordinal: 4, title: 'المحاضرة التالية' },
    ],
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useReportWatch: () => ({ mutate: vi.fn() }),
  useAnswerCheckpoint: () => ({ mutateAsync: vi.fn() }),
  useOfferingFull: () => ({
    data: null,
    isPending: true,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

const LECTURE_WITH_TRANSCRIPT = {
  id: 'lec1',
  offeringId: 'off1',
  title: 'محاضرة الشبكات',
  ordinal: 3,
  durationSec: 600,
  videoUrl: 'https://cdn.example.com/lec1.mp4',
  transcriptUrl: '/api/v1/files/lectures/lec1.vtt',
  createdAt: '2026-01-01T00:00:00.000Z',
  chapters: [],
  checkpoints: [],
  watchEvents: [] as Array<{ watchedSec: number; totalSec: number; completed: boolean }>,
  offering: {
    id: 'off1',
    course: { id: 'c1', name: 'شبكات الحاسوب', code: 'CS301' },
    teacher: { id: 't1', firstName: 'أحمد', lastName: 'الألفي' },
  },
};

const VTT = [
  'WEBVTT',
  '',
  '00:00:01.000 --> 00:00:03.000',
  'مرحباً بكم في محاضرة الشبكات',
  '',
].join('\n');

function renderPlayer() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/lectures/lec1']}>
        <Routes>
          <Route path="/lectures/:lectureId" element={<LecturePlayerPage />} />
          <Route path="/student/lectures/:lectureId" element={<LecturePlayerPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mocks.fetchSpy.mockReset();
  mocks.fetchSpy.mockResolvedValue(new Response(VTT, { status: 200 }));
  vi.stubGlobal('fetch', mocks.fetchSpy);
  mocks.lecture = { ...LECTURE_WITH_TRANSCRIPT };
});

afterEach(() => {
  vi.unstubAllGlobals();
  tlAct(() => { useAuthStore.setState({ accessToken: null, user: null }); });
});

describe('r416 — the transcript fetch rides the Authorization header', () => {
  it('sends Authorization: Bearer <token> when the session holds one', async () => {
    tlAct(() => { useAuthStore.setState({ accessToken: 'tok-r416' }); });
    renderPlayer();

    await waitFor(() => {
      const call = mocks.fetchSpy.mock.calls.find(([u]) => String(u).includes('lec1.vtt'));
      expect(call).toBeDefined();
      expect((call![1] as RequestInit | undefined)?.headers).toEqual({
        Authorization: 'Bearer tok-r416',
      });
    });
  });

  it('a header-less fetch only when no token exists (the logged-out shape stays honest)', async () => {
    tlAct(() => { useAuthStore.setState({ accessToken: null }); });
    renderPlayer();

    await waitFor(() => {
      const call = mocks.fetchSpy.mock.calls.find(([u]) => String(u).includes('lec1.vtt'));
      expect(call).toBeDefined();
      // No token → no Authorization header → the server's 401 surfaces
      // as the honest transcript error state (not a silent wrong-success).
      expect((call![1] as RequestInit | undefined)?.headers ?? {}).toEqual({});
    });
  });
});
