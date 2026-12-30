import { act, renderHook, waitFor } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../src/lib/api';
import { queryClient } from '../../src/lib/queryClient';
import { useUpdateCourse } from '../../src/hooks/resources/admin';
import { useFinishExam, useSubmitAnswer } from '../../src/hooks/resources/exams';
import { useSubmitAssignment } from '../../src/hooks/resources/submissions';
import { useUpsertOfferingGrades } from '../../src/hooks/resources/teacher';

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
const offline = () => act(async () => { onlineManager.setOnline(false); });
const online = () => act(async () => { onlineManager.setOnline(true); });

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { mutations: queryClient.getDefaultOptions().mutations } });
  client.mount();
});
afterEach(async () => {
  await online();
  client.unmount();
  client.clear();
  vi.restoreAllMocks();
});

describe('writes made offline', () => {
  it('a grade save fails at once and is not sent again to the offering chosen next', async () => {
    const post = vi.spyOn(api, 'post').mockRejectedValue(new Error('offline'));
    const hook = renderHook(() => useUpsertOfferingGrades(), { wrapper });
    await offline();
    await act(async () => { hook.result.current.mutate({ offeringId: 'off-1', grades: [] }); });
    await waitFor(() => expect(hook.result.current.isError).toBe(true));
    await online();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith('/offerings/off-1/grades', { grades: [] });
  });

  it('a course edit keeps the id of the course it was typed for', async () => {
    const patch = vi.spyOn(api, 'patch').mockRejectedValue(new Error('offline'));
    const hook = renderHook(() => useUpdateCourse(), { wrapper });
    await offline();
    await act(async () => { hook.result.current.mutate({ id: 'course-a', body: { name: 'A' } }); });
    await waitFor(() => expect(hook.result.current.isError).toBe(true));
    await online();
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith('/courses/course-a', { name: 'A' });
  });

  it('exam answers and the submit still wait for the connection, then send', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { data: {} } } as never);
    const hook = renderHook(() => ({ save: useSubmitAnswer(), finish: useFinishExam() }), { wrapper });
    await offline();
    await act(async () => {
      hook.result.current.save.mutate({ attemptId: 'at-1', questionId: 'q-1', choiceIndex: 2 });
      hook.result.current.finish.mutate('at-1');
    });
    await waitFor(() => expect(hook.result.current.save.isPaused).toBe(true));
    expect(hook.result.current.finish.isPaused).toBe(true);
    expect(post).not.toHaveBeenCalled();
    await online();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0]?.[0]).toBe('/exams/attempts/at-1/answer');
  });

  it('an assignment submit still waits for the connection', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { data: {} } } as never);
    const hook = renderHook(() => useSubmitAssignment('off-1', 'as-1'), { wrapper });
    await offline();
    await act(async () => { hook.result.current.mutate({ textAnswer: 'x' }); });
    await waitFor(() => expect(hook.result.current.isPaused).toBe(true));
    expect(post).not.toHaveBeenCalled();
    await online();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  });
});
