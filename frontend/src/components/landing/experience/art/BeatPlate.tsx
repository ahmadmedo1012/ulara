/**
 * BeatPlate — the printmaking composition behind every story beat (r397).
 *
 * One scene per beat, selected by the beat's row in `beats.ts` — never by a
 * chapter range (that is how wave 1 shipped three identical plates for beats
 * 8–10 and six for 16–21). `SCENES` is a total map: if a beat has no scene the
 * type checker fails, and `validateBeatArt` fails on any shared identity.
 *
 * Language: a flat colour field over the frame (40–70 %), halftone and hatch
 * shade in the margins (each beat owns its own screen density and angle),
 * solid carved silhouettes posed per beat (beats.ts · `pose`) with a 1–2 px
 * crimson misregistration whose offset is also the beat's own, an irregular
 * inked frame with crop marks, and one monumental word cropped by the frame
 * edge. Tokens only, no raster assets.
 *
 * The plate is decorative (aria-hidden): readable copy and every control live
 * in the shell above it.
 */
import type { CSSProperties, ReactNode } from 'react';
import { STATIONS } from '../copy';
import { BEAT_ART, beatArt, toneClass, type BeatArt, type BeatFigure, type BeatPose } from './beats';

/* ── primitives ────────────────────────────────────────────────────── */

/** how each pose carries the head: drop (px in the figure box) and forward tilt */
const POSE_HEAD: Record<BeatPose, { drop: number; tilt: number }> = {
  upright: { drop: 0, tilt: 0 },
  bowed: { drop: 22, tilt: 17 },
  weary: { drop: 18, tilt: 13 },
  lean: { drop: 9, tilt: 9 },
  reach: { drop: 0, tilt: -3 },
  raise: { drop: -4, tilt: -5 },
  mark: { drop: 4, tilt: 5 },
  open: { drop: 0, tilt: 0 },
  study: { drop: 12, tilt: 14 },
  stride: { drop: 0, tilt: -4 },
  summit: { drop: -6, tilt: -6 },
  arrive: { drop: 0, tilt: 0 },
  gather: { drop: 0, tilt: 0 },
};

/** the stroke every carved limb prints (explicit token var, like Thread) */
const LIMB = { fill: 'none', stroke: 'var(--plate-fg)', strokeWidth: 15, strokeLinecap: 'round' as const };

/** a seated/standing carved figure in a 300×460 local box, posed per beat */
function Portrait({
  kind,
  pose = 'upright',
  x = 0,
  y = 0,
  scale = 1,
  tilt = 0,
  mirror = false,
  detail = false,
}: {
  kind: BeatFigure;
  pose?: BeatPose;
  x?: number | string;
  y?: number | string;
  scale?: number | string;
  tilt?: number | string;
  mirror?: boolean;
  /** the carved treatment: spectacles, beard and robe hatching — for the
   * beats whose figure prints large enough to read as a bare silhouette */
  detail?: boolean;
}) {
  if (kind === 'none') return null;
  const shoulder =
    kind === 'dean'
      ? 'M40 460V286q0-84 60-112l50-20 50 20q60 28 60 112v174Z'
      : kind === 'professor'
        ? 'M58 460V300q0-74 54-100l38-16 38 16q54 26 54 100v160Z'
        : 'M62 460V312q0-70 50-94l38-14 38 14q50 24 50 94v148Z';
  const headR = kind === 'student' ? 48 : 52;
  const head = POSE_HEAD[pose];
  const headY = (kind === 'dean' ? 92 : kind === 'professor' ? 98 : 104) + head.drop;

  return (
    <g transform={`translate(${x} ${y}) scale(${mirror ? -scale : scale} ${scale}) translate(${mirror ? -300 : 0} 0)`}>
      <g transform={`rotate(${tilt} 150 ${headY})`}>
        <path d={shoulder} />
        {detail && (
          /* carved shading: the robe carries its own hatch screen, cut in the
             ground colour the way a woodblock's lining knife leaves the paper */
          <g fill="none" stroke="var(--plate-bg)" strokeWidth="5" strokeLinecap="round" opacity="0.9">
            <path d="M96 330l26-20M88 372l30-22M84 414l34-24M126 428l32-24M138 386l28-22M178 438l30-24M188 396l26-20" />
          </g>
        )}
        {/* the pose's own gesture — one carved limb, misregistered with the plate */}
        {pose === 'weary' && (
          <g {...LIMB}>
            <path d="M104 318Q44 368 98 190" />
            <circle cx="98" cy="186" r="11" fill="var(--plate-fg)" stroke="none" />
          </g>
        )}
        {pose === 'lean' && (
          <g {...LIMB}>
            <path d="M214 322Q268 356 260 438" />
            <circle cx="260" cy="442" r="11" fill="var(--plate-fg)" stroke="none" />
          </g>
        )}
        {pose === 'reach' && (
          <g {...LIMB}>
            <path d="M212 322Q280 298 284 222" />
            <circle cx="284" cy="218" r="11" fill="var(--plate-fg)" stroke="none" />
          </g>
        )}
        {pose === 'raise' && (
          <g {...LIMB}>
            <path d="M208 318Q254 238 238 150" />
            <circle cx="238" cy="146" r="11" fill="var(--plate-fg)" stroke="none" />
          </g>
        )}
        {pose === 'mark' && (
          <g {...LIMB}>
            <path d="M98 328Q46 366 44 420" />
            <circle cx="44" cy="424" r="11" fill="var(--plate-fg)" stroke="none" />
            <path d="M28 452 60 410" strokeWidth="9" />
          </g>
        )}
        {pose === 'open' && (
          <g {...LIMB}>
            <path d="M86 322Q26 352 18 410M214 322Q274 352 282 410" />
            <circle cx="18" cy="414" r="11" fill="var(--plate-fg)" stroke="none" />
            <circle cx="282" cy="414" r="11" fill="var(--plate-fg)" stroke="none" />
          </g>
        )}
        {/* the head moves with the pose; the face stays three marks; the
            role's headwear follows the head, so a bowed head never leaves it */}
        <g transform={`rotate(${head.tilt} 150 ${headY + 44})`}>
          <circle cx="150" cy={headY} r={headR} />
          {kind === 'professor' && <path d={`M116 ${headY - 38}h68`} strokeWidth="9" />}
          {kind === 'dean' && <path d={`M100 ${headY - 52}h100v14H100Z`} />}
          {detail ? (
            /* the scholar's face: brow, spectacles and beard — never the
               two-dot smiley the bare dashes read as at a large scale */
            <g>
              <path d={`M124 ${headY - 16}h52`} stroke="var(--plate-bg)" strokeWidth="7" strokeLinecap="round" />
              <circle cx="137" cy={headY - 2} r="10" fill="none" stroke="var(--plate-bg)" strokeWidth="5" />
              <circle cx="163" cy={headY - 2} r="10" fill="none" stroke="var(--plate-bg)" strokeWidth="5" />
              <path d={`M147 ${headY - 2}h6`} stroke="var(--plate-bg)" strokeWidth="4" />
              {/* a solid half-disc hanging from the chin line — a crescent
                  would read as a grin */}
              <path
                d={`M114 ${headY + 24}Q150 ${headY + 72} 186 ${headY + 24}Z`}
                fill="var(--plate-bg)"
                stroke="none"
              />
            </g>
          ) : (
            <>
              <path d={`M126 ${headY - 6}h18M156 ${headY - 6}h18`} stroke="var(--plate-bg)" strokeWidth="5" strokeLinecap="round" />
              <path d={`M136 ${headY + 20}h30`} stroke="var(--plate-bg)" strokeWidth="5" strokeLinecap="round" />
            </>
          )}
        </g>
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

/** a small walker on the map — the figure that walks the lit thread */
function Walker({ pose, x, y, scale = 1 }: { pose: BeatPose; x: number; y: number; scale?: number }) {
  const lean = pose === 'stride' ? -10 : pose === 'study' ? 15 : 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale}) rotate(${lean} 55 164)`}>
      <circle cx="55" cy="26" r="17" />
      <path d="M40 46h30l7 74H33Z" />
      <g fill="none" stroke="var(--plate-fg)" strokeWidth="12" strokeLinecap="round">
        {pose === 'stride' ? <path d="M44 120 26 164m40-44 22 44" /> : <path d="M45 120v44M65 120v44" />}
        {pose === 'summit' && <path d="M38 64 16 18m56 46 22-46" />}
        {pose === 'study' && <path d="M40 72Q20 96 24 122" />}
        {pose === 'arrive' && <path d="M38 66q-14 26-10 50M72 66q14 26 10 50" />}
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

function MapScene({ stations, active, walker }: { stations: number; active: number; walker?: { at: number; pose: BeatPose } }) {
  const path = STATIONS.slice(0, stations).map((s) => `${s.x},${s.y}`).join(' ');
  const stop = walker ? STATIONS[walker.at] : undefined;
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
      {stop && walker && (
        /* the beat's own walker stands at the frontier station of the lit thread */
        <g transform={`translate(${stop.x} ${stop.y})`}>
          <Walker pose={walker.pose} x={stop.x < 200 ? -40 : -55} y={-168} scale={1.05} />
        </g>
      )}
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

/* ── the twenty-four scenes (each reads its beat row) ─────────────── */

const SCENES: Record<string, (beat: BeatArt) => ReactNode> = {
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

  /* 3 · جبل التصحيح — the professor carved into the correction mountain:
     paper slabs on a hatch screen with doubled keylines and carved ruling —
     flat ink on paper, never a soft shadow (F-4-crude-figure/-flat-stacks) */
  'paper-mountain': (b) => (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const w = 260 + i * 92;
        const y = 700 - i * 58;
        const x = 720 - w / 2;
        const slab = `M${x} ${y}h${w}l-22 ${-40}h-${w - 44}Z`;
        return (
          <g key={i}>
            {/* the offset keyline: a hard second stroke, printmaker's double
                line — not a blur, not a shadow */}
            <path d={slab} fill="none" stroke="var(--plate-fg)" strokeWidth="3" opacity="0.85" transform="translate(9 7)" />
            <path d={slab} fill="url(#exp-hatch-paper-mountain)" stroke="var(--plate-fg)" strokeWidth="4" />
            <path
              d={`M${x + 34} ${y - 13}h${w - 128}M${x + 52} ${y - 27}h${w - 168}`}
              fill="none"
              stroke="var(--plate-bg)"
              strokeWidth="4"
              opacity="0.5"
            />
          </g>
        );
      })}
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" pose={b.pose} x="170" y="310" scale="0.94" tilt="7" detail />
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

  /* 5 · من المتعثر — the professor leaning into the lamp's scan */
  'lamp-scan': (b) => (
    <g>
      <Matrix x={220} y={150} w={1000} h={560} cols={9} rows={4} seeded={[3, 9, 12, 18, 22, 26, 31, 33]} />
      <path d="M320 720 520 300h280l-200 420Z" fill="var(--plate-accent)" opacity="0.2" />
      <circle cx="700" cy="330" r="54" fill="var(--plate-accent)" />
      <circle cx="700" cy="330" r="26" fill="var(--plate-fg)" />
      <path d="M700 276V180" stroke="var(--plate-fg)" strokeWidth="8" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" pose={b.pose} x="1030" y="360" scale="0.78" tilt="4" mirror />
      </g>
    </g>
  ),

  /* 6 · موضوع ضعيف ليلة الاختبار — head in hand at the night window */
  'night-window': (b) => (
    <g>
      <path d="M180 130h1080v640H180Z" fill="none" stroke="var(--plate-fg)" strokeWidth="10" />
      <path d="M720 130v640M180 450h1080" stroke="var(--plate-fg)" strokeWidth="10" />
      <circle cx="980" cy="270" r="86" fill="var(--plate-panel)" opacity="0.9" />
      <circle cx="1010" cy="248" r="78" fill="var(--plate-bg)" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" pose={b.pose} x="240" y="290" scale="0.92" tilt="-6" />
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

  /* 8 · خيط الطالبة — she reaches for where her thread enters the panel */
  'thread-student': (b) => (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={`M${140 + i * 400} 200h340v520H${140 + i * 400}Z`} fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="6" />
          <path d={`M${180 + i * 400} 240h260v120H${180 + i * 400}Z`} fill="none" stroke="var(--plate-fg)" strokeWidth="3" opacity="0.4" />
        </g>
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" pose={b.pose} x="150" y="360" scale="0.62" tilt="4" />
      </g>
      <Thread d="M340 470C520 560 700 400 900 470s260 90 380 10" tone="accent" />
    </g>
  ),

  /* 9 · خيط الأستاذ — the opposite seat, reaching across for his thread */
  'thread-professor': (b) => (
    <g>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <path d={`M${140 + i * 400} 200h340v520H${140 + i * 400}Z`} fill="none" stroke="var(--plate-fg)" strokeWidth="6" />
          <path d={`M${180 + i * 400} 440h260v120H${180 + i * 400}Z`} fill="var(--plate-fg)" opacity="0.12" />
        </g>
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" pose={b.pose} x="540" y="330" scale="0.66" tilt="-6" mirror />
      </g>
      <Thread d="M1120 300C980 380 820 300 700 380s-120 130-260 60" tone="ink" />
      <circle cx="700" cy="380" r="20" fill="var(--plate-accent)" />
    </g>
  ),

  /* 10 · خيط المؤسسة — the dean stands tall, arms open to the gold thread */
  'thread-institution': (b) => (
    <g>
      <path d="M880 190h380v440H880Z" fill="var(--plate-accent)" opacity="0.16" />
      <path d="M910 220h320v380H910Z" fill="none" stroke="var(--plate-accent)" strokeWidth="8" />
      <path d="M940 260h260M940 320h200M940 380h260M940 440h160" stroke="var(--plate-fg)" strokeWidth="5" opacity="0.5" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="dean" pose={b.pose} x="1020" y="220" scale="0.78" tilt="0" />
      </g>
      <Thread d="M180 700C400 620 560 720 760 640s160-260 320-250" tone="gold" />
      <circle cx="180" cy="700" r="22" fill="var(--plate-fg)" />
    </g>
  ),

  /* 11 · التأسيس */
  'map-foundation': () => <MapScene stations={5} active={0} />,
  /* 12 · التمكّن — the walker pauses over the tenth station, studying it */
  'map-mastery': (b) => <MapScene stations={10} active={1} walker={{ at: 9, pose: b.pose }} />,
  /* 13 · التوسّع — the walker strides into the new phase's first station */
  'map-expansion': (b) => <MapScene stations={15} active={2} walker={{ at: 10, pose: b.pose }} />,
  /* 14 · الإتقان — the walker reaches the summit and lifts both arms */
  'map-completion': (b) => (
    <g>
      <MapScene stations={20} active={3} walker={{ at: 19, pose: b.pose }} />
      <circle cx="1230" cy="250" r="86" fill="none" stroke="var(--plate-accent)" strokeWidth="10" />
      <circle cx="1230" cy="250" r="60" fill="none" stroke="var(--plate-fg)" strokeWidth="4" opacity="0.6" />
    </g>
  ),

  /* 15 · الخيط على الطاولة — the professor opens both arms over the matrix */
  'thread-on-desk': (b) => (
    <g>
      <Desk x={420} y={640} w={820} h={30} />
      <Matrix x={500} y={330} w={600} h={300} cols={6} rows={3} seeded={[0, 2, 5, 8, 11, 13, 16]} />
      <Thread d="M120 200C300 320 360 520 520 640" tone="accent" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" pose={b.pose} x="110" y="240" scale="0.78" tilt="2" />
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

  /* 17 · مسار الإتقان — the walker arrives at the last station, التخرّج */
  'mastery-path': (b) => {
    /* the walker stands on the frontier (last) station — a guarded
       local instead of a non-null assertion (r376 copy-lint reads the
       source text and the «!» read as a shouty mark) */
    const last = STATIONS[STATIONS.length - 1] ?? STATIONS[0] ?? { x: 0, y: 0 };
    return (
    <g>
      <g transform="translate(90 250) scale(1.26)">
        <path d="M20 10h960v300H20Z" fill="none" stroke="var(--plate-fg)" strokeWidth="6" />
        <polyline points={STATIONS.map((s) => `${s.x},${s.y}`).join(' ')} fill="none" stroke="var(--plate-accent)" strokeWidth="10" strokeLinecap="round" />
        {STATIONS.map((s) => (
          <circle key={s.index} cx={s.x} cy={s.y} r={s.index % 5 === 4 ? 16 : 9} fill={s.index % 5 === 4 ? 'var(--plate-accent)' : 'var(--plate-panel)'} stroke="var(--plate-fg)" strokeWidth="4" />
        ))}
        <g transform={`translate(${last.x} ${last.y})`}>
          <Walker pose={b.pose} x={-55} y={-168} scale={1.15} />
        </g>
      </g>
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={200 + i * 270} y={810} width={220} height={22} fill={i === 3 ? 'var(--plate-accent)' : 'var(--plate-fg)'} opacity={0.35 + i * 0.2} />
      ))}
    </g>
    );
  },

  /* 18 · الفصول المقلوبة — two listeners before the screen, one hand raised */
  'flipped-lecture': (b) => (
    <g>
      <rect x="140" y="160" width="1160" height="440" fill="var(--plate-panel)" stroke="var(--plate-fg)" strokeWidth="9" />
      <circle cx="720" cy="380" r="78" fill="var(--plate-accent)" />
      <path d="m696 340 70 40-70 40Z" fill="var(--plate-panel)" />
      <path d="M200 700h420M200 760h340M760 700h480M760 760h380" stroke="var(--plate-fg)" strokeWidth="9" strokeLinecap="round" opacity="0.6" />
      <path d="M200 660h1040" stroke="var(--plate-accent)" strokeWidth="6" />
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" pose={b.pose} x="1040" y="480" scale="0.48" tilt="-4" />
        <Portrait kind="student" x="260" y="500" scale="0.42" tilt="3" mirror />
      </g>
    </g>
  ),

  /* 19 · دورة البحوث — the student marks her note between page and sources */
  'research-cycle': (b) => (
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
      <g className="exp-beat-plate-figure">
        <Portrait kind="student" pose={b.pose} x="920" y="470" scale="0.48" tilt="-4" />
      </g>
    </g>
  ),

  /* 20 · الواجبات والاختبارات — the professor's pen ticks a cell of the ledger */
  'grading-ledger': (b) => (
    <g>
      <Matrix x={140} y={160} w={900} h={600} cols={5} rows={5} seeded={[0, 2, 4, 7, 9, 12, 14, 18, 21]} />
      {[0, 1, 2, 3, 4].map((r) => (
        <path key={r} d={`m${200 + (r % 2) * 30} ${220 + r * 110} 18 18 34-42`} fill="none" stroke={r === 3 ? 'var(--plate-accent)' : 'var(--plate-fg)'} strokeWidth="9" />
      ))}
      <g className="exp-beat-plate-figure">
        <Portrait kind="professor" pose={b.pose} x="1020" y="300" scale="0.76" tilt="4" />
      </g>
      <path d="M1080 700h300" stroke="var(--plate-accent)" strokeWidth="10" />
    </g>
  ),

  /* 21 · المجتمع والتدريب — a gathered table: one leans in, one speaks, one writes */
  'community-table': (b) => (
    <g>
      <ellipse cx="720" cy="700" rx="420" ry="120" fill="var(--plate-accent)" />
      <ellipse cx="720" cy="700" rx="420" ry="120" fill="none" stroke="var(--plate-fg)" strokeWidth="8" />
      {/* the row's pose names the treatment; the trio carries its own sub-poses */}
      <g className="exp-beat-plate-figure">
        {b.pose === 'gather' ? (
          <>
            <Portrait kind="student" pose="lean" x="240" y="330" scale="0.66" tilt="6" />
            <Portrait kind="student" pose="open" x="600" y="300" scale="0.7" tilt="0" />
            <Portrait kind="professor" pose="mark" x="960" y="340" scale="0.64" tilt="-6" />
          </>
        ) : (
          <Portrait kind="student" pose={b.pose} x="600" y="300" scale="0.7" />
        )}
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

  /* 23 · الباب مفتوح — the arch is a carved ink outline, not a pale
     translucent fill: a paper ghost at this size prints as a soft glow
     blob behind the chapter card (F-23-glow) */
  'open-door': () => (
    <g>
      <path d="M700 820V300a260 260 0 0 1 520 0v520Z" fill="none" stroke="var(--plate-fg)" strokeWidth="12" />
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

/* ── per-beat print texture ───────────────────────────────────────────
 * The misregistration offset, the hatch spacing/angle, the halftone scale
 * and the margin band widths are part of a beat's composition identity:
 * two beats that drew the same figure at the same misregistration would
 * still read as one plate reprinted. Modes not listed here take the plate
 * default — the bespoke rows are the beats the wave flagged as generic.
 */
interface PlateTexture {
  /** the crimson twin's offset — its DIRECTION is part of the identity */
  readonly misreg: readonly [number, number];
  /** halftone spacing factor (1 = the plate default grid) */
  readonly halftone: number;
  /** hatch line spacing in pattern units (smaller = denser) */
  readonly hatch: number;
  /** hatch screen angle */
  readonly angle: number;
  /** [left halftone band, right hatch band] widths */
  readonly bands: readonly [number, number];
  /** an optional localized hatch patch over the beat's own region */
  readonly patch?: readonly [number, number, number, number, number];
}

const TEXTURES: Record<string, PlateTexture> = {
  'paper-mountain': { misreg: [7, 4], halftone: 0.72, hatch: 6, angle: 52, bands: [380, 160], patch: [520, 280, 600, 470, 0.22] },
  'lamp-scan': { misreg: [-6, -7], halftone: 1.35, hatch: 14, angle: -18, bands: [220, 260], patch: [220, 150, 1000, 240, 0.15] },
  'night-window': { misreg: [5, 7], halftone: 1.1, hatch: 9, angle: 64, bands: [340, 180], patch: [760, 130, 500, 320, 0.2] },
  'thread-student': { misreg: [-7, -4], halftone: 0.9, hatch: 12, angle: 28, bands: [260, 220] },
  'thread-professor': { misreg: [8, -6], halftone: 1.2, hatch: 8, angle: -32, bands: [200, 300] },
  'thread-institution': { misreg: [-5, 6], halftone: 0.8, hatch: 16, angle: 44, bands: [240, 240] },
  'map-mastery': { misreg: [6, -6], halftone: 1, hatch: 10, angle: 36, bands: [280, 260] },
  'map-expansion': { misreg: [9, -3], halftone: 0.75, hatch: 7, angle: -24, bands: [360, 140] },
  'map-completion': { misreg: [4, 8], halftone: 0.65, hatch: 5, angle: 58, bands: [180, 340] },
  'thread-on-desk': { misreg: [-8, 5], halftone: 1.25, hatch: 11, angle: -40, bands: [320, 200] },
  'mastery-path': { misreg: [7, -7], halftone: 0.95, hatch: 13, angle: 20, bands: [240, 280] },
  'flipped-lecture': { misreg: [-6, 8], halftone: 1.4, hatch: 6, angle: -12, bands: [400, 120], patch: [140, 160, 1160, 440, 0.14] },
  'research-cycle': { misreg: [5, -8], halftone: 0.85, hatch: 9, angle: 50, bands: [260, 240], patch: [940, 180, 320, 500, 0.18] },
  'grading-ledger': { misreg: [8, 6], halftone: 0.7, hatch: 7, angle: -48, bands: [300, 180], patch: [140, 160, 900, 600, 0.12] },
  'community-table': { misreg: [-4, -7], halftone: 1.15, hatch: 12, angle: 14, bands: [340, 220] },
};

const DEFAULT_TEXTURE: PlateTexture = { misreg: [6, -5], halftone: 1, hatch: 10, angle: 35, bands: [300, 200] };

const FIELD_LINES = ['اقرأ بعمق', 'مارس بدقّة', 'أتقن بثبات'] as const;

export function BeatPlate({ chapter, recede = false }: { chapter: number; recede?: boolean }) {
  const beat: BeatArt = beatArt(chapter);
  const scene = SCENES[beat.mode]!;
  const tex = TEXTURES[beat.mode] ?? DEFAULT_TEXTURE;
  const isField = beat.archetype === 'field';
  const style = { '--plate-ch': chapter } as CSSProperties;
  /* pattern ids carry the mode: two plates can never collide on a def id */
  const htId = `exp-ht-${beat.mode}`;
  const hatchId = `exp-hatch-${beat.mode}`;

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
          <pattern id={htId} width={14 * tex.halftone} height={14 * tex.halftone} patternUnits="userSpaceOnUse">
            <circle cx={4 * tex.halftone} cy={4 * tex.halftone} r={2.6 * tex.halftone} className="exp-beat-plate-dot" />
            <circle cx={11 * tex.halftone} cy={11 * tex.halftone} r={1.4 * tex.halftone} className="exp-beat-plate-dot exp-beat-plate-dot--faint" />
          </pattern>
          <pattern id={hatchId} width={tex.hatch} height={tex.hatch} patternUnits="userSpaceOnUse" patternTransform={`rotate(${tex.angle})`}>
            <line x1="0" y1="0" x2="0" y2={tex.hatch} className="exp-beat-plate-hatch" strokeWidth="2" />
          </pattern>
        </defs>

        {/* 1 · the flat colour field */}
        <rect width="1440" height="900" className="exp-beat-plate-field" />
        {beat.tone === 'split' && <rect x="720" width="720" height="900" className="exp-beat-plate-field-alt" />}

        {/* 2 · shade bands in the margins, at the beat's own density */}
        <rect width={tex.bands[0]} height="900" fill={`url(#${htId})`} opacity="0.3" />
        <rect x={1440 - tex.bands[1]} width={tex.bands[1]} height="900" fill={`url(#${hatchId})`} opacity="0.3" />
        {tex.patch && (
          <rect x={tex.patch[0]} y={tex.patch[1]} width={tex.patch[2]} height={tex.patch[3]} fill={`url(#${hatchId})`} opacity={tex.patch[4]} />
        )}

        {/* 3 · the beat's own scene, with its own crimson misregistration */}
        <g className="exp-beat-plate-figure">
          <g className="exp-beat-plate-misreg" transform={`translate(${tex.misreg[0]} ${tex.misreg[1]})`}>
            {scene(beat)}
          </g>
          {scene(beat)}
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
