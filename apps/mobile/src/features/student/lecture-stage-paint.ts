import { ds } from "@/design/tokens";

/** Fixed Petrol surface and paper ink over video, independent of app theme. */
export const lectureStagePaint = {
  background: ds.dark.bg,
  foreground: ds.dark.text,
  scrimOpacity: 0.82,
  trackOpacity: 0.48,
  bufferOpacity: 0.72,
  playedOpacity: 0.95,
} as const;
