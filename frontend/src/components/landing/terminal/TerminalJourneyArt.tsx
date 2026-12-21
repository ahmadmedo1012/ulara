import type { ReactNode } from 'react';

export type JourneyScene = 'attendance' | 'materials' | 'assessment' | 'reports';

type JourneyLabel = readonly [text: string, x: number, y: number];
type JourneyPlate = { code: string; labels: readonly [JourneyLabel, JourneyLabel, JourneyLabel]; drawing: ReactNode };

const plates: Record<JourneyScene, JourneyPlate> = {
  attendance: {
    code: 'SESSION',
    labels: [['موعد الجلسة', 405, 50], ['قائمة الشُّعبة', 248, 59], ['إثبات الحضور', 114, 123]],
    drawing: <>
      <path className="tl-feature-trace" d="M344 132h-53l-30-28h-37M218 104h-37v67h-27M158 166l-5 5 5 5" />
      <rect className="tl-feature-plate" x="305" y="32" width="200" height="170" rx="14" />
      <path className="tl-feature-line" d="M305 76h200M349 23v23M460 23v23M329 114h151M329 150h151M366 90v90M405 90v90M444 90v90" />
      <rect className="tl-feature-node" x="411" y="118" width="27" height="26" rx="5" />
      <path className="tl-feature-ink" d="m417 131 5 5 9-10" />
      <rect className="tl-feature-plate" x="211" y="75" width="74" height="62" rx="10" />
      <circle className="tl-feature-line" cx="234" cy="96" r="7" /><path className="tl-feature-line" d="M222 120v-3a12 12 0 0 1 24 0v3m8-23h20m-20 11h16m-16 11h12" />
      <circle className="tl-feature-node" cx="114" cy="172" r="37" /><path className="tl-feature-ink" d="m95 172 12 12 24-26" />
    </>,
  },
  materials: {
    code: 'LEARNING',
    labels: [['محتوى الشُّعبة', 464, 65], ['المحاضرة', 126, 55], ['ملفّات المقرّر', 227, 211]],
    drawing: <>
      <path className="tl-feature-trace" d="M399 120h-51l-26-25h-20m46 25-26 43h-70v21H199M205 179l-6 5 6 5" />
      <path className="tl-feature-plate" d="M365 65h57l17 17h69v88h-143z" />
      <path className="tl-feature-line" d="M365 103h143m-111 23h65m-65 19h49" />
      <rect className="tl-feature-plate" x="88" y="33" width="219" height="121" rx="13" />
      <path className="tl-feature-line" d="M103 126h187m-181 15h19m12 0h16" />
      <circle className="tl-feature-node" cx="197" cy="82" r="28" /><path className="tl-feature-ink" d="m190 69 19 13-19 13z" />
      <rect className="tl-feature-plate" x="75" y="163" width="103" height="54" rx="8" />
      <rect className="tl-feature-plate" x="90" y="171" width="103" height="54" rx="8" />
      <path className="tl-feature-line" d="M108 187h65m-65 13h49m-49 13h56" />
    </>,
  },
  assessment: {
    code: 'ASSESSMENT',
    labels: [['نشر المطلوب', 421, 54], ['تسليم الطالب', 281, 82], ['تصحيح المدرّس', 103, 124]],
    drawing: <>
      <path className="tl-feature-trace" d="M411 96h-62l-32 35h-79l-34 32h-66m6-5-6 5 6 5" />
      <path className="tl-feature-plate" d="M381 32h83l26 26v101H381z" />
      <path className="tl-feature-line" d="M464 32v26h26m-89 26h60m-60 20h52m-52 20h62" />
      <rect className="tl-feature-plate" x="239" y="78" width="83" height="107" rx="10" />
      <path className="tl-feature-line" d="M259 152h43v14h-43z" /><path className="tl-feature-trace" d="M281 104v32m-12-21 12-11 12 11" />
      <rect className="tl-feature-plate" x="61" y="117" width="112" height="103" rx="12" />
      <path className="tl-feature-line" d="M79 143h43m-43 18h29m-29 18h28" />
      <circle className="tl-feature-node" cx="144" cy="185" r="26" /><path className="tl-feature-ink" d="m131 184 9 9 16-18" />
    </>,
  },
  reports: {
    code: 'REPORTS',
    labels: [['نطاق الشُّعبة', 457, 57], ['الحضور والدرجات', 308, 121], ['مؤشّرات إجمالية', 115, 55]],
    drawing: <>
      <path className="tl-feature-trace" d="M452 122h-68V69h-50m50 53v52h-50m-60-105h-50v53h-55m105 52h-50v-52m-49-6-6 6 6 6" />
      <rect className="tl-feature-plate" x="407" y="71" width="101" height="105" rx="11" />
      <path className="tl-feature-line" d="m428 118 30-16 29 16-29 17zM428 130l30 17 29-17m-59 12 30 17 29-17" />
      <rect className="tl-feature-plate" x="269" y="34" width="78" height="68" rx="8" />
      <rect className="tl-feature-plate" x="269" y="143" width="78" height="66" rx="8" />
      <path className="tl-feature-line" d="m282 59 4 4 7-8m-11 25 4 4 7-8m8-17h31m-31 22h31m-44 79h38m-38 15h38m-38 15h38" />
      <rect className="tl-feature-plate" x="53" y="70" width="127" height="105" rx="13" />
      <path className="tl-feature-line" d="M72 105h59m-59 19h59m-59 19h59" />
      <circle className="tl-feature-node" cx="153" cy="105" r="4" />
      <circle className="tl-feature-node" cx="153" cy="124" r="4" />
      <circle className="tl-feature-node" cx="153" cy="143" r="4" />
    </>,
  },
};

/** Illustrative relationships only: no product UI, figures, or records. */
export function TerminalJourneyArt({ scene }: { scene: JourneyScene }) {
  const plate = plates[scene];
  return <div className="tl-feature-art">
    <div className="tl-feature-art-meta" aria-hidden="true"><bdi>ULARA / {plate.code}</bdi><span>مخطّط توضيحي</span></div>
    <svg viewBox="0 0 560 240" className="tl-feature-drawing" focusable="false" aria-hidden="true">
      <path className="tl-feature-register" d="M20 42V20h22m476 0h22v22m-520 156v22h22m476 0h22v-22" />
      {plate.drawing}
      {plate.labels.map(([label, x, y], i) => <g key={label} className="tl-feature-point" transform={`translate(${x} ${y})`}>
        <rect x="-20" y="-11" width="40" height="22" rx="5" />
        <text textAnchor="middle" dominantBaseline="central" direction="ltr">0{i + 1}</text>
      </g>)}
    </svg>
    <ol className="tl-feature-labels" role="list" aria-label="العناصر في المخطّط">{plate.labels.map(([label], i) => <li key={label}><bdi aria-hidden="true">0{i + 1}</bdi>{label}</li>)}</ol>
  </div>;
}
