/**
 * r374 — the mastery path's emblem + station names.
 *
 * Originally (r369 slice 03) this generator drew twenty game-style badges
 * for a «20-level ladder». r374 re-voices the same progression as an
 * academic path: four named phases, five stations each, every station a
 * study competency. The emblem is now a sober progress ring — a static
 * ring, an arc that reads the station's position in the path, and a core
 * whose weight marks the phase. No rays, no halo, no stars.
 *
 * The landing keeps its own twin (components/landing/r369/index.tsx
 * «MasteryEmblem»); the two never share a tree. Styles: the
 * .g369-badge-* family lives in styles/landing/r369-app.css §6.
 */

export const LEVEL_NAMES = [
  /* التأسيس */
  'القراءة', 'التلخيص', 'المراجعة', 'التدريب', 'التقويم الذاتي',
  /* التمكّن */
  'التطبيق', 'التحليل', 'المقارنة', 'الاستدلال', 'البرهان',
  /* التوسّع */
  'التركيب', 'النقد', 'البحث', 'التوثيق', 'العرض',
  /* الإتقان */
  'الإشراف', 'التدريس', 'المساهمة', 'الاعتماد', 'التخرّج',
] as const;

export const LEVEL_TIER_GROUPS = ['التأسيس', 'التمكّن', 'التوسّع', 'الإتقان'] as const;

export function LevelBadge({ level, size = 40 }: { level: number; size?: number }) {
  const phase = Math.min(3, Math.floor(level / 5)); // 0..3
  const marks = ['leaf', 'sky', 'violet', 'amber'] as const;
  const r = 15.5;
  const circumference = 2 * Math.PI * r;
  const filled = ((level + 1) / 20) * circumference;
  return (
    <svg
      className="g369-badge-svg" width={size} height={size} viewBox="0 0 48 48"
      data-tier={marks[phase]} aria-hidden="true" focusable="false"
    >
      <circle cx="24" cy="24" r={r} className="g369-badge-ring" />
      <circle
        cx="24" cy="24" r={r} className="g369-badge-arc"
        transform="rotate(-90 24 24)"
        strokeDasharray={`${filled} ${circumference}`}
      />
      <circle
        cx="24" cy="24"
        r={phase === 0 ? 2.6 : phase === 1 ? 3.2 : phase === 2 ? 3.8 : 4.4}
        className="g369-badge-core"
      />
      {phase === 3 && <path d="M18 24.5 22.5 29 31 19.5" className="g369-badge-tick" />}
    </svg>
  );
}
