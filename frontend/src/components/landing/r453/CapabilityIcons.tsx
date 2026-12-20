import type { ReactNode } from 'react';

// Original 32-unit technical glyphs for the ten workspace capabilities.
const drawing = {
  schedule: 'M6 9h20v16H6zM10 6v6m12-6v6M6 14h20M10 18h2m3 0h2m3 0h2m-12 3h2m3 0h2',
  attendance: 'M9 9h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2zm3-1V6h8v2m-9 9 3 3 6-6m0 7h2',
  lectures: 'M5 8h22v14H5zm9 4v6l5-3-5-3zm2 10v4m-6 0h12',
  assignments: 'M8 6h12l4 4v16H8zm12 0v5h4M12 14h8m-8 4h6m-6 4h4',
  exams: 'M7 6h18v20H7zm4 6h2m3 0h5m-10 4h2m3 0h5m-10 4h2m3 0h5m-9-9v2m0 6v2',
  grades: 'M7 7v18h19m-15-7 4-4 4 2 5-7m-4 0h4v4M12 22h10',
  notifications: 'M10 20v-6a6 6 0 0 1 12 0v6l2 2H8zm4 4a2 2 0 0 0 4 0m7-16h4m-2-2v4',
  reports: 'M7 6h18v20H7zm4 14v-4m5 4v-9m5 9v-6m-10 2h2m3-5h2m3 3h2m-12 9h10',
  messages: 'M6 8h20v13H15l-5 4v-4H6zm5 5h10m-10 4h7',
  archive: 'M6 7h20v5H6zm2 5v13h16V12m-12 5h8m-7 4h6',
} as const;

export type R453Capability = keyof typeof drawing;

export function R453CapabilityIcon({ name }: { name: R453Capability }) {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d={drawing[name]} />
    </svg>
  );
}

export const terminalCapabilityIcons = Object.fromEntries(
  (Object.keys(drawing) as R453Capability[]).map((name) => [name, <R453CapabilityIcon key={name} name={name} />]),
) as Record<R453Capability, ReactNode>;
