/** Elapsed media clock. Transcript timestamps pad the minutes; authoring does not. */
export function formatElapsedClock(seconds: number, minMinuteDigits: 1 | 2): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = String(total % 60).padStart(2, '0');
  const mins = hours > 0 || minMinuteDigits === 2 ? String(minutes).padStart(2, '0') : String(minutes);
  return hours > 0 ? `${hours}:${mins}:${secs}` : `${mins}:${secs}`;
}
