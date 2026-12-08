/**
 * Logo.tsx: the RN port of the <Logo>
 * (frontend/src/brand/Logo.tsx, the web implementation of record).
 *
 * The GEOMETRY is shared byte-identical (mark.ts · lockups.ts ·
 * wordmark.generated.ts are verbatim copies, enforced by
 * `npm run tokens:check`), and the variant math below mirrors the web
 * implementation: lockup (RTL: mark right, «أُلارا» left) · mark ·
 * wordmark · stacked (mark / «أُلارا» / ULARA).
 *
 * The mark is the official kit's U (mark.ts): ONE round-capped stroke
 * `MARK_VESSEL_PATH` plus the one gold `MARK_STAR_PATH` star seated on the
 * right stem. Round caps and joins throughout.
 *
 * Animation lives in the Boot loader (components/ui/boot.tsx), which
 * drives the two MarkLayers; <Logo> itself is static.
 */
import type { ReactNode } from "react";
import Svg, { G, Path } from "react-native-svg";
import { useTheme } from "../design/theme";
import { worldAmber, worldDark, worldLight } from "@/brand/world";
import {
  MARK_STAR,
  MARK_STAR_PATH,
  MARK_VESSEL_PATH,
  MARK_VESSEL_STROKE,
  MARK_VIEWBOX,
} from "./mark";
import { LOCKUP, STACKED, WORDMARK_VIEWBOX } from "./lockups";
import { WORDMARK_AR, WORDMARK_LATIN } from "./wordmark.generated";

export type LogoVariant = "lockup" | "mark" | "wordmark" | "stacked";
/** 'auto' follows the live palette; 'ink'/'paper' are world-contract
 *  literal settings for fixed grounds; 'mono' is one colour. 'royal',
 *  'orange' and 'sienna' are retired spellings kept as aliases of 'ink'.
 *  (Lane 4 world re-key: every tone rides the contract inks + the amber
 *  signal star — the r397 crimson kit no longer paints anything.) */
export type LogoTone = "auto" | "ink" | "paper" | "mono" | "royal" | "orange" | "sienna";

export function Logo({
  variant = "lockup",
  size = 32,
  tone = "auto",
  testID,
}: {
  /** default 'lockup' (horizontal, RTL order: mark right, wordmark left) */
  variant?: LogoVariant;
  /** mark height in px; lockup/stacked scale from it. In the 'wordmark'
   * variant it is the wordmark's ink height in px. */
  size?: number;
  /** 'auto' = the live palette (ink text · royal cornerstone — themes with
   * the app); 'ink'/'paper'/'royal' are literal one-colour settings
   * for fixed backgrounds (BRAND.md §tones). */
  tone?: LogoTone;
  testID?: string;
}): ReactNode {
  const { palette } = useTheme();
  const ink =
    tone === "paper"
      ? worldDark.ink
      : tone === "ink" || tone === "royal" || tone === "orange" || tone === "sienna"
        ? worldLight.ink
        : palette.text;
  const star =
    tone === "auto"
      ? palette.accent
      : tone === "paper"
        ? worldAmber.dark
        : tone === "mono"
          ? ink
          : worldAmber.light;

  /* ── the mark (shared by mark/lockup/stacked) ─────────────────────── */
  const markShape = (
    <>
      <Path
        d={MARK_VESSEL_PATH}
        fill="none"
        stroke={ink}
        strokeWidth={MARK_VESSEL_STROKE}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Path
        d={MARK_STAR_PATH}
        transform={`translate(${MARK_STAR.x} ${MARK_STAR.y}) rotate(${MARK_STAR.rotate})`}
        fill={star}
        stroke={star}
        strokeWidth={MARK_STAR.stroke}
        strokeLinejoin="round"
      />
    </>
  );

  const wordPath = (transform: string) => (
    <Path d={WORDMARK_AR.d} transform={transform || undefined} fill={ink} />
  );
  const latinPath = (transform: string) => (
    <Path d={WORDMARK_LATIN.d} transform={transform} fill={ink} />
  );

  /* ── variant canvases (size = mark height; wordmark: ink height) ──── */
  let viewBox: string;
  let width: number;
  let height: number;
  let body: ReactNode;

  if (variant === "mark") {
    viewBox = MARK_VIEWBOX;
    width = size;
    height = size;
    body = markShape;
  } else if (variant === "wordmark") {
    viewBox = WORDMARK_VIEWBOX;
    width = +((size * WORDMARK_AR.ink.w) / WORDMARK_AR.ink.h).toFixed(2);
    height = size;
    body = wordPath("");
  } else if (variant === "stacked") {
    viewBox = STACKED.viewBox;
    /* the mark is 64 * markScale units tall on this canvas */
    {
      const k = size / (64 * STACKED.markScale);
      width = +(STACKED.w * k).toFixed(2);
      height = +(STACKED.h * k).toFixed(2);
    }
    body = (
      <G>
        <G transform={`translate(${STACKED.mark.x} ${STACKED.mark.y}) scale(${STACKED.markScale})`}>{markShape}</G>
        {wordPath(`translate(${STACKED.ar.x} ${STACKED.ar.y}) scale(${STACKED.ar.scale})`)}
        {latinPath(`translate(${STACKED.latin.x} ${STACKED.latin.y}) scale(${STACKED.latin.scale})`)}
      </G>
    );
  } else {
    viewBox = LOCKUP.viewBox;
    width = +((size * LOCKUP.w) / LOCKUP.h).toFixed(2);
    height = size;
    body = (
      <G>
        {wordPath(`translate(${LOCKUP.ar.x} ${LOCKUP.ar.y}) scale(${LOCKUP.ar.scale})`)}
        <G transform={`translate(${LOCKUP.mark.x} ${LOCKUP.mark.y})`}>{markShape}</G>
      </G>
    );
  }

  return (
    <Svg
      viewBox={viewBox}
      width={width}
      height={height}
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel="أُلارا"
    >
      {body}
    </Svg>
  );
}
