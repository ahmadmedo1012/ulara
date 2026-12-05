/**
 * Tablet master-detail. On the `expanded` width class (>= 840 dp, next to the
 * navigation rail) a list screen splits: the list stays on the reading-start
 * edge at a fixed measure, the selected item opens in a pane beside it instead
 * of a sheet or a pushed route. On phones and `medium` windows nothing changes:
 * `MasterDetail` renders only the master and the caller keeps its phone
 * behaviour (sheet / push). Direction follows the app (RTL: list on the right).
 *
 * Pure parts (`masterDetailMode`, MASTER_PANE_WIDTH) carry the decision and are
 * unit tested; `useMasterDetail` is the one reader of the window.
 */
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { useLayoutClass, type LayoutClass } from "@/design/layout";
import { T } from "@/components/ui/text";

/** Master (list) pane width: ~ 46 Arabic characters per row line, never a slab. */
export const MASTER_PANE_WIDTH = 380;

export type MasterDetailMode = "split" | "single";

/** Only `expanded` splits. Everything narrower keeps the phone flow. */
export function masterDetailMode(layoutClass: LayoutClass): MasterDetailMode {
  return layoutClass === "expanded" ? "split" : "single";
}

/** True when the screen should render master and detail side by side. */
export function useMasterDetail(): boolean {
  return masterDetailMode(useLayoutClass()) === "split";
}

export interface MasterDetailProps {
  /** The list. Always rendered. */
  master: ReactNode;
  /** The selected item's body, or null when nothing is selected. */
  detail: ReactNode | null;
  /** Shown in the detail pane while nothing is selected. */
  emptyTitle: string;
  emptyMessage?: string;
}

export function MasterDetail({ master, detail, emptyTitle, emptyMessage }: MasterDetailProps) {
  const p = usePalette();
  const split = useMasterDetail();
  if (!split) return <>{master}</>;
  return (
    <View testID="master-detail" style={{ flex: 1, flexDirection: "row" }}>
      <View testID="master-pane" style={{ width: MASTER_PANE_WIDTH, borderEndWidth: StyleSheet.hairlineWidth, borderColor: p.rule }}>
        {master}
      </View>
      <View testID="detail-pane" style={{ flex: 1, backgroundColor: p.bg }}>
        {detail ?? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: sp[24], gap: sp[8] }}>
            <T variant="h4" weight="bold" align="center">
              {emptyTitle}
            </T>
            {emptyMessage ? (
              <T variant="sm" color="muted" align="center">
                {emptyMessage}
              </T>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}
