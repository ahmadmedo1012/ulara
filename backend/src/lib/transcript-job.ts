/**
 * A speech-to-text job runs after its request has been answered, so the process
 * can end under it and leave the row QUEUED or RUNNING for good. A job older
 * than this is dead: it reads as failed and may be started again.
 */
export const TRANSCRIPT_JOB_STALE_MS = 10 * 60_000;

const STALE_MESSAGE = 'توقفت عملية التحويل قبل أن تكتمل — أعد المحاولة.';

type JobRow = { transcriptStatus: string; transcriptError?: string | null; transcriptStartedAt: Date | null };

/** A lecture row for a read: a dead job shows as failed, and the job's start time is dropped. */
export function withLiveTranscriptStatus<T extends JobRow>(row: T) {
  const { transcriptStartedAt, ...rest } = row;
  const dead =
    (rest.transcriptStatus === 'QUEUED' || rest.transcriptStatus === 'RUNNING') &&
    (transcriptStartedAt?.getTime() ?? 0) < Date.now() - TRANSCRIPT_JOB_STALE_MS;
  return dead ? { ...rest, transcriptStatus: 'FAILED' as const, transcriptError: STALE_MESSAGE } : rest;
}
