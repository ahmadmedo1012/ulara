/**
 * ChartState — the loading / empty / error seats of the house chart
 * card (r395 data-viz language).
 *
 * A chart that has nothing to draw yet must still hold its SHAPE: the
 * card keeps its title and min-height so the resolve swap lands at
 * ~0 CLS, and the state composes the shared primitives (ChartSkeleton
 * / EmptyState / ErrorState) unmodified. The states render OUTSIDE
 * ChartFrame's `role="img"` on purpose — an interactive retry inside
 * an image role is an a11y violation, and `role="status"` already
 * announces the news.
 *
 * Voice: calm academic. Empty/error may carry the mascot art (the
 * identity line reserves it for exactly these states); the loading
 * seat stays silent geometry.
 */
import { ChartSkeleton, EmptyState, ErrorState } from '../primitives/States';
import '../../styles/charts/ul-chart.css';

export type ChartStateKind = 'loading' | 'empty' | 'error';

export type ChartStateProps = {
  /** Which non-data seat to render. */
  state: ChartStateKind;
  /** The chart's accessible name AND its visible heading — the same
      title the drawn chart will wear, so the swap is seamless. */
  title: string;
  /** Reserved drawing height (px) — must match the chart's height prop. */
  height?: number;
  /** Empty-state copy override (house default stays honest: no fake data). */
  emptyTitle?: string;
  emptyDescription?: string;
  /** Error detail (best-effort Arabic extraction happens in ErrorState). */
  error?: unknown;
  onRetry?: () => void;
  /** Extra class on the root card (matches the chart's className). */
  className?: string;
  /** Seat inside a framed section: no card chrome, sr-only title. */
  bare?: boolean;
};

const DEFAULT_EMPTY_TITLE = 'لا توجد بيانات كافية للرسم بعد';
const DEFAULT_EMPTY_DESC = 'سيظهر المخطط تلقائيًّا بمجرد توفر البيانات — لا يُرسم شيء من بيانات مُختلقة.';

export function ChartState({
  state,
  title,
  height = 220,
  emptyTitle,
  emptyDescription,
  error,
  onRetry,
  className,
  bare = false,
}: ChartStateProps): JSX.Element {
  const classes = ['ul-chart', 'ul-chart--state', bare ? 'ul-chart--bare' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <figure
      className={classes}
      style={{ minHeight: height }}
      aria-label={title}
    >
      <h3 className={bare ? 'ul-chart-title visually-hidden' : 'ul-chart-title'}>{title}</h3>
      {state === 'loading' ? (
        <div className="ul-chart-statebox" style={{ height }}>
          <ChartSkeleton height={height} />
        </div>
      ) : state === 'empty' ? (
        <div className="ul-chart-statebox" style={{ height }}>
          <EmptyState
            title={emptyTitle ?? DEFAULT_EMPTY_TITLE}
            description={emptyDescription ?? DEFAULT_EMPTY_DESC}
          />
        </div>
      ) : (
        <div className="ul-chart-statebox" style={{ height }}>
          <ErrorState error={error} onRetry={onRetry} />
        </div>
      )}
    </figure>
  );
}
