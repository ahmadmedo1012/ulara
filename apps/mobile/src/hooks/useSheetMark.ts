import { useCallback, useEffect, useRef } from "react";

/**
 * Call the returned function when sending; call its result when the reply lands.
 * False means the sheet has since been reopened holding something else, so a
 * late reply must leave it alone.
 */
export function useSheetMark(open: boolean, values: unknown[]) {
  const session = useRef(0);
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  });
  useEffect(() => {
    if (open) session.current += 1;
  }, [open]);
  return useCallback(() => {
    const sentFrom = session.current;
    const sent = JSON.stringify(latest.current);
    return () => session.current === sentFrom || JSON.stringify(latest.current) === sent;
  }, []);
}
