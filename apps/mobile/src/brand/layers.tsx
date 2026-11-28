import { Animated } from "react-native";
import Svg, { Path } from "react-native-svg";
import {
  MARK_STAR,
  MARK_STAR_PATH,
  MARK_VESSEL_PATH,
  MARK_VESSEL_STROKE,
  MARK_VIEWBOX,
} from "./mark";

/**
 * MarkLayers: the canonical mark as TWO separately-animatable svg layers,
 * for seats that animate the U and the star independently (the Boot
 * loader: the U draws as loading progresses, the star pops and breathes).
 * <Logo> renders both inside ONE Svg root, which cannot carry per-element
 * animation, so these single-layer exports are the brand system's
 * sanctioned answer.
 *
 * Logo-gate rule (scripts/brand/logo-gate.sh §3): the MARK_* constants are
 * consumed ONLY inside the brand system. Animated seats import THESE
 * components through the barrel (`@/brand`); they never touch the
 * geometry constants or the svg primitives themselves.
 *
 * Each layer renders the mark's own canvas (MARK_VIEWBOX) at `size`;
 * stack them in an absolutely-positioned seat to compose the exact figure
 * <Logo variant="mark"> renders.
 */

/** The U's path length in viewBox units (two 23-ish stems plus the bowl,
 * measured once from MARK_VESSEL_PATH). Used for the stroke-draw. */
export const MARK_VESSEL_LENGTH = 80.6;

/** The U: ONE round-capped stroke. `drawn` (0..1) is how much of it is
 * drawn: 1 = the whole mark (default), 0 = nothing. */
export function MarkVesselLayer({
  size,
  color,
  drawn = 1,
}: {
  size: number;
  color: string;
  drawn?: number;
}) {
  const clamped = Math.min(1, Math.max(0, drawn));
  return (
    <Svg viewBox={MARK_VIEWBOX} width={size} height={size}>
      <Path
        d={MARK_VESSEL_PATH}
        fill="none"
        stroke={color}
        strokeWidth={MARK_VESSEL_STROKE}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={clamped < 1 ? `${MARK_VESSEL_LENGTH} ${MARK_VESSEL_LENGTH}` : undefined}
        strokeDashoffset={clamped < 1 ? MARK_VESSEL_LENGTH * (1 - clamped) : undefined}
      />
    </Svg>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The U with an Animated.Value `progress` (0..1) driving the draw. The
 * value must be driven by the JS driver (stroke-dashoffset is not a native
 * style); it is one prop on one path, cheap. */
export function AnimatedMarkVesselLayer({
  size,
  color,
  progress,
}: {
  size: number;
  color: string;
  progress: Animated.Value;
}) {
  const offset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [MARK_VESSEL_LENGTH, 0],
  });
  return (
    <Svg viewBox={MARK_VIEWBOX} width={size} height={size}>
      <AnimatedPath
        d={MARK_VESSEL_PATH}
        fill="none"
        stroke={color}
        strokeWidth={MARK_VESSEL_STROKE}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={`${MARK_VESSEL_LENGTH} ${MARK_VESSEL_LENGTH}`}
        strokeDashoffset={offset}
      />
    </Svg>
  );
}

/** The star: the one gold star seated at the right stem's top, tilted as
 * <Logo> draws it. The layer's own canvas is the mark's, so scaling this
 * layer scales about the mark centre; seats that want a star-centred
 * scale pass `origin` through their wrapper (see BootMark). */
export function MarkStarLayer({ size, color }: { size: number; color: string }) {
  return (
    <Svg viewBox={MARK_VIEWBOX} width={size} height={size}>
      <Path
        d={MARK_STAR_PATH}
        transform={`translate(${MARK_STAR.x} ${MARK_STAR.y}) rotate(${MARK_STAR.rotate})`}
        fill={color}
        stroke={color}
        strokeWidth={MARK_STAR.stroke}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Star centre as fractions of the layer's canvas, for transform-origin
 * maths in animated seats. */
export const STAR_CENTER_FRACTION = {
  fx: MARK_STAR.x / 64,
  fy: MARK_STAR.y / 64,
} as const;
