/**
 * BeatPlate — the printmaking composition behind every story beat (r397).
 *
 * One scene per beat, selected by the beat's row in `beats.ts` — never by a
 * chapter range (that is how wave 1 shipped three identical plates for beats
 * 8–10 and six for 16–21). `SCENES` is a total map: if a beat has no scene the
 * type checker fails, and `validateBeatArt` fails on any shared identity.
 *
 * Language: a flat colour field over the frame (40–70 %), halftone and hatch
 * shade in the margins, solid carved silhouettes with a 1–2 px crimson
 * misregistration, an irregular inked frame with crop marks, and one
 * monumental word cropped by the frame edge. Tokens only, no raster assets.
 *
 * The plate is decorative (aria-hidden): readable copy and every control live
 * in the shell above it.
 */
import type { CSSProperties, ReactNode } from 'react';
import { STATIONS } from '../copy';
import { BEAT_ART, beatArt, toneClass, type BeatArt, type BeatFigure } from './beats';

/* ── primitives ────────────────────────────────────────────────────── */

/** a seated/standing carved figure in a 300×460 local box */
function Portrait({
  kind,
  x = 0,
  y = 0,
  scale = 1,
  tilt = 0,
  mirror = false,
}: {
  kind: BeatFigure;
  x?: number | string;
  y?: number | string;
  scale?: number | string;
  tilt?: number | string;
  mirror?: boolean;
}) {
  if (kind === 'none') return null;
  const shoulder =
    kind === 'dean'
      ? 'M40 460V286q0-84 60-112l50-20 50 20q60 28 60 112v174Z'
      : kind === 'professor'
        ? 'M58 460V300q0-74 54-100l38-16 38 16q54 26 54 100v160Z'
        : 'M62 460V312q0-70 50-94l38-14 38 14q50 24 50 94v148Z';
  const headY = kind === 'dean' ? 92 : kind === 'professor' ? 98 : 104;
  const headR = kind === 'student' ? 48 : 52;

  return (
    <g transform={`translate(${x} ${y}) scale(${mirror ? -scale : scale} ${scale}) translate(${mirror ? -300 : 0} 0)`}>
      <g transform={`rotate(${tilt} 150 ${headY})`}>
        <path d={shoulder} />
        <circle cx="150" cy={headY} r={headR} />
        {/* the face is three marks — emotion is posture, not features */}
        <path d={`M126 ${headY - 6}h18M156 ${headY - 6}h18`} stroke="var(--plate-bg)" strokeWidth="5" strokeLinecap="round" />
        <path d={`M136 ${headY + 20}h30`} stroke="var(--plate-bg)" strokeWidth="5" strokeLinecap="round" />
        {kind === 'professor' && <path d="M116 60h68" strokeWidth="9" />}
        {kind === 'dean' && <path d="M100 40h100v14H100Z" />}
        {kind === 'student' && (
          /* satchel spilling paper */
          <g>
            <path d="M196 306h64v92h-58q-22-30-6-92Z" opacity="0.55" />
            <path d="M206 398c26 22 46 6 62 26s20 32 40 26" fill="none" strokeWidth="7" />
          </g>
        )}
      </g>
    </g>
  );
}

function Desk({ x, y, w = 520, h = 26 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <g>
      <path d={`M${x} ${y}h${w}v${h}H${x}Z`} />
      <path d={`M${x + 26} ${y + h}h18v190h-18Zm${w - 70} 0h18v190h-18Z`} opacity="0.8" />
    </g>
  );
}

function Thread({ d, tone }: { d: string; tone: 'accent' | 'ink' | 'gold' }) {
  return <path d={d} fill="none" stroke={`var(--plate-${tone === 'accent' ? 'accent' : tone})`} strokeWidth="9" strokeLinecap="round" />;
}

function MapScene({ stations, active }: { stations: number; active: number }) {
  const path = STATIONS.slice(0, stations).map((s) => `${s.x},${s.y}`).join(' ');
  return (
    <g transform="translate(150 210) scale(1.14)">
      <path d="M40 20H960V480H40Z" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="6" />
      <polyline
        points={STATIONS.map((s) => `${s.x},${s.y}`).join(' ')}
        fill="none"
        stroke="var(--plate-fg)"
        strokeWidth="4"
        strokeDasharray="5 16"
        opacity="0.5"
      />
      {path && <polyline points={path} fill="none" stroke="var(--plate-accent)" strokeWidth="12" strokeLinecap="round" />}
      {STATIONS.map((s) => {
        const done = s.index < stations;
        const phase = s.phaseIndex;
        return (
          <circle
            key={s.index}
            cx={s.x}
            cy={s.y}
            r={done ? 15 : 8}
            fill={done ? (phase === active ? 'var(--plate-accent)' : 'var(--plate-fg)') : 'none'}
            stroke={done ? 'var(--plate-accent)' : 'var(--plate-fg)'}
            strokeWidth="4"
            opacity={done ? 1 : 0.45}
          />
        );
      })}
    </g>
  );
}

function Matrix({ x, y, w, h, cols, rows, seeded }: { x: number; y: number; w: number; h: number; cols: number; rows: number; seeded: number[] }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="6" />
      {Array.from({ length: cols - 1 }, (_, i) => (
        <path key={`c${i}`} d={`M${x + ((i + 1) * w) / cols} ${y}V${y + h}`} stroke="var(--plate-fg)" strokeWidth="2" opacity="0.35" />
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <path key={`r${i}`} d={`M${x} ${y + ((i + 1) * h) / rows}H${x + w}`} stroke="var(--plate-fg)" strokeWidth="2" opacity="0.35" />
      ))}
      {seeded.map((n, i) => {
        const cx = x + ((n % cols) + 0.5) * (w / cols);
        const cy = y + (Math.floor(n / cols) % rows + 0.5) * (h / rows);
        return <circle key={i} cx={cx} cy={cy} r={i % 4 === 0 ? 13 : 8} fill={i % 4 === 0 ? 'var(--plate-accent)' : 'var(--plate-fg)'} opacity="0.9" />;
      })}
    </g>
  );
}

/* ── the twenty-four scenes ────────────────────────────────────────── */

const SCENES: Record<string, () => ReactNode> = {
  /* 0 · نقطة حبر على ورق */
  'ink-drop': () => (
    <g>
      <circle cx="720" cy="430" r="196" fill="var(--plate-accent)" />
      <circle cx="720" cy="430" r="74" fill="var(--plate-fg)" />
      <path d="M1004 128 862 402" stroke="var(--plate-fg)" strokeWidth="22" strokeLinecap="round" />
      <path d="m862 402-16 44 40-26Z" fill="var(--plate-accent)" stroke="var(--plate-fg)" strokeWidth="6" />
      <path d="M720 132v96" stroke="var(--plate-fg)" strokeWidth="7" strokeDasharray="10 14" />
      <path d="M120 742h1200" stroke="var(--plate-fg)" strokeWidth="3" opacity="0.4" />
    </g>
  ),

  /* 1 · باب الصفحة الأول */
  'threshold-door': () => (
    <g>
      <path d="M120 640h1200v26H120Z" fill="var(--plate-fg)" />
      <path d="M700 640V236a150 150 0 0 1 300 0v404Z" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="9" />
      <path d="M760 640V250a90 90 0 0 1 180 0v390Z" fill="none" stroke="var(--plate-accent)" strokeWidth="9" />
      <path d="M120 236h520v404H120Z" fill="none" stroke="var(--plate-fg)" strokeWidth="7" opacity="0.55" />
      <path d="M160 292h440M160 360h380M160 428h440M160 496h300" stroke="var(--plate-fg)" strokeWidth="6" opacity="0.35" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="250" y="180" scale="0.82" tilt="-6" />
      </g>
    </g>
  ),

  /* 2 · أوراق بلا خريطة */
  'desk-chaos': () => (
    <g>
      <Desk x={560} y={620} w={700} />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="120" y="180" scale="1.02" tilt="8" />
      </g>
      {([
        [700, 300, 210, 150, -9],
        [880, 250, 190, 140, 7],
        [1000, 360, 210, 150, -4],
        [760, 470, 180, 130, 5],
        [960, 520, 200, 140, -7],
      ] as Array<[number, number, number, number, number]>).map(([x, y, w, h, r], i) => (
        <g key={i} transform={`rotate(${r} ${x + w / 2} ${y + h / 2})`}>
          <rect x={x} y={y} width={w} height={h} fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="4" />
          <path d={`M${x + 24} ${y + 34}h${w - 60}M${x + 24} ${y + 62}h${w - 96}`} stroke="var(--plate-fg)" strokeWidth="4" opacity="0.5" />
        </g>
      ))}
      <Thread d="M420 640C600 520 760 610 980 470s300-150 380-40" tone="accent" />
    </g>
  ),

  /* 3 · جبل التصحيح */
  'paper-mountain': () => (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const w = 260 + i * 92;
        const y = 700 - i * 58;
        return (
          <path
            key={i}
            d={`M${720 - w / 2} ${y}h${w}l-22 ${-40}h-${w - 44}Z`}
            fill="var(--plate-panel)"
            stroke="var(--plate-fg)"
            strokeWidth="4"
            opacity={0.95}
          />
        );
      })}
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" x="180" y="330" scale="0.94" tilt="5" />
      </g>
      <Desk x={120} y={700} w={420} />
      <path d="M600 760h240" stroke="var(--plate-accent)" strokeWidth="12" strokeLinecap="round" />
    </g>
  ),

  /* 4 · موعد من لا مكان */
  'date-block': () => (
    <g>
      <path d="M640 150h620v620H640Z" fill="var(--plate-accent)" stroke="var(--plate-fg)" strokeWidth="10" />
      <path d="M640 300h620M640 450h620M640 600h620M795 150v620M950 150v620M1105 150v620" stroke="var(--plate-panel)" strokeWidth="4" opacity="0.6" />
      <circle cx="1105" cy="450" r="76" fill="none" stroke="var(--plate-panel)" strokeWidth="14" />
      <path d="M1092 414v40l30 22" fill="none" stroke="var(--plate-panel)" strokeWidth="10" strokeLinecap="round" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="150" y="300" scale="0.8" tilt="-8" />
      </g>
      <path d="M180 790h360" stroke="var(--plate-fg)" strokeWidth="4" opacity="0.5" />
    </g>
  ),

  /* 5 · من المتعثر */
  'lamp-scan': () => (
    <g>
      <Matrix x={220} y={150} w={1000} h={560} cols={9} rows={4} seeded={[3, 9, 12, 18, 22, 26, 31, 33]} />
      <path d="M320 720 520 300h280l-200 420Z" fill="var(--plate-accent)" opacity="0.2" />
      <circle cx="700" cy="330" r="54" fill="var(--plate-accent)" />
      <circle cx="700" cy="330" r="26" fill="var(--plate-fg)" />
      <path d="M700 276V180" stroke="var(--plate-fg)" strokeWidth="8" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" x="1000" y="380" scale="0.78" tilt="4" />
      </g>
    </g>
  ),

  /* 6 · موضوع ضعيف ليلة الاختبار */
  'night-window': () => (
    <g>
      <path d="M180 130h1080v640H180Z" fill="none" stroke="var(--plate-fg)" strokeWidth="10" />
      <path d="M720 130v640M180 450h1080" stroke="var(--plate-fg)" strokeWidth="10" />
      <circle cx="980" cy="270" r="86" fill="var(--plate-panel)" opacity="0.9" />
      <circle cx="1010" cy="248" r="78" fill="var(--plate-bg)" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="240" y="290" scale="0.92" tilt="10" />
      </g>
      <path d="M420 700h300" stroke="var(--plate-fg)" strokeWidth="10" />
      <circle cx="600" cy="600" r="26" fill="var(--plate-accent)" />
      <path d="M600 574V470" stroke="var(--plate-accent)" strokeWidth="7" strokeDasharray="8 12" />
    </g>
  ),

  /* 7 · ثلاث جمل على قرمزي (the FIELD hero frame) */
  'field-mantra': () => (
    <g>
      <path d="M0 120h1440M0 780h1440" stroke="var(--plate-accent)" strokeWidth="3" opacity="0.45" />
      <circle cx="1240" cy="690" r="120" fill="none" stroke="var(--plate-accent)" strokeWidth="6" opacity="0.5" />
      <circle cx="1240" cy="690" r="66" fill="none" stroke="var(--plate-accent)" strokeWidth="4" opacity="0.7" />
    </g>
  ),

  /* 8 · خيط الطالبة */
  'thread-student': () => (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={`M${140 + i * 400} 200h340v520H${140 + i * 400}Z`} fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="6" />
          <path d={`M${180 + i * 400} 240h260v120H${180 + i * 400}Z`} fill="none" stroke="var(--plate-fg)" strokeWidth="3" opacity="0.4" />
        </g>
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="150" y="380" scale="0.62" tilt="4" />
      </g>
      <Thread d="M340 470C520 560 700 400 900 470s260 90 380 10" tone="accent" />
    </g>
  ),

  /* 9 · خيط الأستاذ */
  'thread-professor': () => (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={`M${140 + i * 400} 200h340v520H${140 + i * 400}Z`} fill="none" stroke="var(--plate-fg)" strokeWidth="6" />
          <path d={`M${180 + i * 400} 440h260v120H${180 + i * 400}Z`} fill="var(--plate-fg)" opacity="0.12" />
        </g>
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" x="540" y="340" scale="0.66" tilt="6" />
      </g>
      <Thread d="M1120 300C980 380 820 300 700 380s-120 130-260 60" tone="ink" />
      <circle cx="700" cy="380" r="20" fill="var(--plate-accent)" />
    </g>
  ),

  /* 10 · خيط المؤسسة */
  'thread-institution': () => (
    <g>
      <path d="M880 190h380v440H880Z" fill="var(--plate-accent)" opacity="0.16" />
      <path d="M910 220h320v380H910Z" fill="none" stroke="var(--plate-accent)" strokeWidth="8" />
      <path d="M940 260h260M940 320h200M940 380h260M940 440h160" stroke="var(--plate-fg)" strokeWidth="5" opacity="0.5" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="dean" x="1020" y="240" scale="0.72" tilt="0" />
      </g>
      <Thread d="M180 700C400 620 560 720 760 640s160-260 320-250" tone="gold" />
      <circle cx="180" cy="700" r="22" fill="var(--plate-fg)" />
    </g>
  ),

  /* 11 · التأسيس */
  'map-foundation': () => <MapScene stations={5} active={0} />,
  /* 12 · التمكّن */
  'map-mastery': () => <MapScene stations={10} active={1} />,
  /* 13 · التوسّع */
  'map-expansion': () => <MapScene stations={15} active={2} />,
  /* 14 · الإتقان */
  'map-completion': () => (
    <g>
      <MapScene stations={20} active={3} />
      <circle cx="1230" cy="250" r="86" fill="none" stroke="var(--plate-accent)" strokeWidth="10" />
      <circle cx="1230" cy="250" r="60" fill="none" stroke="var(--plate-fg)" strokeWidth="4" opacity="0.6" />
    </g>
  ),

  /* 15 · الخيط على الطاولة */
  'thread-on-desk': () => (
    <g>
      <Desk x={420} y={640} w={820} h={30} />
      <Matrix x={500} y={330} w={600} h={300} cols={6} rows={3} seeded={[0, 2, 5, 8, 11, 13, 16]} />
      <Thread d="M120 200C300 320 360 520 520 640" tone="accent" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" x="120" y="260" scale="0.72" tilt="6" />
      </g>
      <circle cx="520" cy="640" r="18" fill="var(--plate-accent)" />
    </g>
  ),

  /* 16 · مصفوفة الإتقان */
  'mastery-matrix': () => (
    <g>
      <Matrix x={140} y={180} w={1160} h={560} cols={8} rows={4} seeded={[1, 3, 6, 9, 12, 15, 18, 21, 24, 26, 29]} />
      <path d="M140 820h1160" stroke="var(--plate-accent)" strokeWidth="10" />
    </g>
  ),

  /* 17 · مسار الإتقان */
  'mastery-path': () => (
    <g>
      <g transform="translate(90 250) scale(1.26)">
        <path d="M20 10h960v300H20Z" fill="none" stroke="var(--plate-fg)" strokeWidth="6" />
        <polyline points={STATIONS.map((s) => `${s.x},${s.y}`).join(' ')} fill="none" stroke="var(--plate-accent)" strokeWidth="10" strokeLinecap="round" />
        {STATIONS.map((s) => (
          <circle key={s.index} cx={s.x} cy={s.y} r={s.index % 5 === 4 ? 16 : 9} fill={s.index % 5 === 4 ? 'var(--plate-accent)' : 'var(--plate-panel)'} stroke="var(--plate-fg)" strokeWidth="4" />
        ))}
      </g>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={200 + i * 270} y={810} width={220} height={22} fill={i === 3 ? 'var(--plate-accent)' : 'var(--plate-fg)'} opacity={0.35 + i * 0.2} />
      ))}
    </g>
  ),

  /* 18 · الفصول المقلوبة */
  'flipped-lecture': () => (
    <g>
      <rect x="140" y="160" width="1160" height="440" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="9" />
      <circle cx="720" cy="380" r="78" fill="var(--plate-accent)" />
      <path d="m696 340 70 40-70 40Z" fill="var(--plate-panel)" />
      <path d="M200 700h420M200 760h340M760 700h480M760 760h380" stroke="var(--plate-fg)" strokeWidth="9" strokeLinecap="round" opacity="0.6" />
      <path d="M200 660h1040" stroke="var(--plate-accent)" strokeWidth="6" />
    </g>
  ),

  /* 19 · دورة البحوث */
  'research-cycle': () => (
    <g>
      <rect x="150" y="130" width="740" height="640" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="8" />
      <path d="M200 210h640M200 270h540M200 330h640M200 390h480M200 450h620M200 510h520M200 570h600M200 630h420" stroke="var(--plate-fg)" strokeWidth="6" opacity="0.5" />
      <path d="M200 690h300" stroke="var(--plate-accent)" strokeWidth="10" strokeLinecap="round" />
      <g transform="rotate(-6 1090 300)">
        <rect x="940" y="180" width="300" height="210" fill="var(--plate-accent)" stroke="var(--plate-fg)" strokeWidth="6" />
        <path d="M980 250h220M980 300h180" stroke="var(--plate-panel)" strokeWidth="8" />
      </g>
      <g transform="rotate(5 1090 560)">
        <rect x="960" y="470" width="280" height="200" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="6" />
        <path d="M1000 540h200M1000 590h160" stroke="var(--plate-fg)" strokeWidth="8" />
      </g>
    </g>
  ),

  /* 20 · الواجبات والاختبارات */
  'grading-ledger': () => (
    <g>
      <Matrix x={140} y={160} w={900} h={600} cols={5} rows={5} seeded={[0, 2, 4, 7, 9, 12, 14, 18, 21]} />
      {[0, 1, 2, 3, 4].map((r) => (
        <path key={r} d={`m${200 + (r % 2) * 30} ${220 + r * 110} 18 18 34-42`} fill="none" stroke={r === 3 ? 'var(--plate-accent)' : 'var(--plate-fg)'} strokeWidth="9" />
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" x="1080" y="300" scale="0.76" tilt="4" />
      </g>
      <path d="M1080 700h300" stroke="var(--plate-accent)" strokeWidth="10" />
    </g>
  ),

  /* 21 · المجتمع والتدريب */
  'community-table': () => (
    <g>
      <ellipse cx="720" cy="700" rx="420" ry="120" fill="var(--plate-accent)" />
      <ellipse cx="720" cy="700" rx="420" ry="120" fill="none" stroke="var(--plate-fg)" strokeWidth="8" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="240" y="330" scale="0.66" tilt="6" />
        <Portrait kind="student" x="600" y="300" scale="0.7" tilt="0" />
        <Portrait kind="professor" x="960" y="340" scale="0.64" tilt="-6" />
      </g>
      <circle cx="720" cy="690" r="46" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="6" />
    </g>
  ),

  /* 22 · لوح المعايير */
  'standards-board': () => (
    <g>
      <rect x="200" y="150" width="760" height="520" fill="var(--plate-panel)" stroke="var(--plate-accent)" strokeWidth="10" />
      <path d="M320 150v520M440 150v520M560 150v520M680 150v520M800 150v520M200 270h760M200 390h760M200 510h760" stroke="var(--plate-accent)" strokeWidth="4" opacity="0.7" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`m${248 + (i % 3) * 130} ${200 + Math.floor(i / 3) * 120} 22 22 44-50`} fill="none" stroke="var(--plate-accent)" strokeWidth="9" />
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="dean" x="1000" y="250" scale="0.8" tilt="0" />
      </g>
      <path d="M200 700h760" stroke="var(--plate-fg)" strokeWidth="12" />
    </g>
  ),

  /* 23 · الباب مفتوح */
  'open-door': () => (
    <g>
      <path d="M700 820V300a260 260 0 0 1 520 0v520Z" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="12" />
      <path d="M790 820V320a170 170 0 0 1 340 0v500Z" fill="var(--plate-accent)" />
      <path d="M880 820V340a80 80 0 0 1 160 0v480Z" fill="var(--plate-panel)" />
      <path d="M120 820h1248" stroke="var(--plate-fg)" strokeWidth="16" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" x="180" y="340" scale="0.86" tilt="-4" />
      </g>
      <path d="M400 760C520 660 540 560 620 520s120 40 200-60" fill="none" stroke="var(--plate-accent)" strokeWidth="10" strokeLinecap="round" />
      <circle cx="400" cy="760" r="16" fill="var(--plate-accent)" />
    </g>
  ),
};

/** compile-time totality: every ledger mode must have a scene */
const MISSING = BEAT_ART.filter((b) => !SCENES[b.mode]).map((b) => b.mode);
if (MISSING.length > 0) {
  throw new Error(`BeatPlate: no scene for ${MISSING.join(', ')}`);
}

const FIELD_LINES = ['اقرأ بعمق', 'مارس بدقّة', 'أتقن بثبات'] as const;

export function BeatPlate({ chapter, recede = false }: { chapter: number; recede?: boolean }) {
  const beat: BeatArt = beatArt(chapter);
  const scene = SCENES[beat.mode]!;
  const isField = beat.archetype === 'field';
  const style = { '--plate-ch': chapter } as CSSProperties;

  return (
    <div
      className={`exp-beat-plate ${toneClass(beat.tone)}${recede ? ' exp-beat-plate--recede' : ''}`}
      style={style}
      data-archetype={beat.archetype}
      data-mode={beat.mode}
      data-beat={beat.index}
      aria-hidden="true"
    >
      <svg className="exp-beat-plate-svg" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <pattern id="exp-halftone" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="4" r="2.6" className="exp-beat-plate-dot" />
            <circle cx="11" cy="11" r="1.4" className="exp-beat-plate-dot exp-beat-plate-dot--faint" />
          </pattern>
          <pattern id="exp-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="10" className="exp-beat-plate-hatch" strokeWidth="2" />
          </pattern>
        </defs>

        {/* 1 · the flat colour field */}
        <rect width="1440" height="900" className="exp-beat-plate-field" />
        {beat.tone === 'split' && <rect x="720" width="720" height="900" className="exp-beat-plate-field-alt" />}

        {/* 2 · shade bands in the margins */}
        <rect width="300" height="900" fill="url(#exp-halftone)" opacity="0.3" />
        <rect x="1240" width="200" height="900" fill="url(#exp-hatch)" opacity="0.3" />

        {/* 3 · the beat's own scene, with the crimson misregistration */}
        <g className="exp-beat-plate-figure">
          <g className="exp-beat-plate-misreg" transform="translate(6 -5)">
            {scene()}
          </g>
          {scene()}
        </g>

        {/* 4 · the irregular inked frame + crop marks */}
        <path
          className="exp-beat-plate-frame"
          d="M28 24 Q 720 14 1412 26 Q 1422 450 1410 876 Q 720 886 30 874 Q 18 450 28 24 Z"
          fill="none"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
        <path
          className="exp-beat-plate-mark"
          d="M60 60h34M60 60v34M1380 60h-34M1380 60v34M60 840h34M60 840v-34M1380 840h-34M1380 840v-34"
          fill="none"
          strokeWidth="2"
        />
      </svg>

      {/* 5 · monumental type — the FIELD beat carries the mantra alone */}
      {isField ? (
        <div className="exp-beat-plate-mantra">
          {FIELD_LINES.map((line, i) => (
            <span key={line} className={`exp-beat-plate-mantra-line is-${i}`}>
              {line}
            </span>
          ))}
        </div>
      ) : (
        <span className="exp-beat-plate-ghost" data-ghost={beat.ghost}>
          {beat.ghost}
        </span>
      )}
    </div>
  );
}
