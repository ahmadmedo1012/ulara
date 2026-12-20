import { useId } from 'react';
import { Bell, BookOpen, Building2, CalendarDays, ChartNoAxesColumn, ClipboardCheck, ClipboardList, FileText, FolderOpen, GraduationCap, Layers3, LockKeyhole, MessageSquare, Network, Presentation, School, UserRoundCheck, UsersRound, type LucideIcon } from 'lucide-react';
import './academic-diagram.css';

type Node = readonly [label: string, icon: LucideIcon];
type Diagram = { code: string; nodes: readonly Node[]; layout: 'chain' | 'branch' | 'collect'; description: string };

// One drawing language, distinct operations: chains are sequences, branches
// are scoped views or outputs, and converging lines aggregate records.
const diagrams = {
  'atlas-organization': { code: 'ACADEMIC', layout: 'chain', nodes: [['الجامعة', Building2], ['الكلية', School], ['القسم', Network], ['البرنامج', GraduationCap], ['المقرّر', BookOpen]], description: 'يتدرّج هيكل الجامعة من الكلية إلى القسم، وتربط الخطّة الأكاديمية البرنامج بمقرّراته.' },
  'atlas-communication': { code: 'COMM', layout: 'branch', nodes: [['الجامعة', Building2], ['حساب المستخدم', LockKeyhole], ['التنبيهات', Bell], ['المحادثات', MessageSquare]], description: 'يجمع حساب المستخدم تنبيهاته ومحادثاته، ضمن نطاق الحساب.' },

  structure: { code: 'ORG', layout: 'chain', nodes: [['الجامعة', Building2], ['الكلية', School], ['القسم', Network], ['المقرّر', BookOpen]], description: 'يرتبط المقرّر بقسمه، والقسم بكليته ضمن الجامعة.' },
  'admin-offering': { code: 'OFFER', layout: 'branch', nodes: [['المقرّر', BookOpen], ['شُعبة الفصل', Layers3], ['المدرّس', Presentation], ['السعة والقاعة', School]], description: 'تربط الإدارة المخوّلة شُعبة الفصل بالمقرّر وتحدّد المدرّس والسعة والقاعة.' },
  'admin-course': { code: 'RECORD', layout: 'chain', nodes: [['الكلية', School], ['القسم', Network], ['سجلّ المقرّرات', ClipboardList]], description: 'تراجع الإدارة المخوّلة سجل المقرّرات في سياق القسم والكلية ضمن مؤسستها.' },
  'teacher-attendance': { code: 'ATTEND', layout: 'chain', nodes: [['شُعبة المدرّس', Layers3], ['الجلسة', CalendarDays], ['قائمة الشُّعبة', UsersRound], ['إثبات الحضور', UserRoundCheck]], description: 'يسجّل المدرّس حضور طلاب شُعبته في الجلسة.' },
  'student-schedule': { code: 'TIME', layout: 'branch', nodes: [['شُعبة الطالب', Layers3], ['الجدول', CalendarDays], ['موعد الجلسة', Presentation], ['القاعة', School]], description: 'يصل الطالب من جدوله إلى موعد جلسته وقاعتها عند تحديدها.' },
  'student-lectures': { code: 'LECTURE', layout: 'chain', nodes: [['شُعبة الطالب', Layers3], ['المحاضرات', Presentation], ['درس منشور', BookOpen]], description: 'يرى الطالب المحاضرات المنشورة لشُعبته.' },
  'student-materials': { code: 'MATERIAL', layout: 'chain', nodes: [['شُعبة الطالب', Layers3], ['المواد', FolderOpen], ['ملفّ منشور', FileText]], description: 'يصل الطالب إلى الملفات والمواد المنشورة لشُعبته.' },
  'teacher-assignments': { code: 'ASSIGN', layout: 'chain', nodes: [['واجب منشور', ClipboardList], ['تسليم الطالب', FileText], ['تصحيح المدرّس', ClipboardCheck]], description: 'ينتقل الواجب المنشور من تسليم الطالب إلى التصحيح لدى مدرّس شُعبته.' },
  'student-exams': { code: 'EXAM', layout: 'chain', nodes: [['الشُّعبة', Layers3], ['اختبار منشور', ClipboardList], ['طالب مسجّل', GraduationCap]], description: 'يظهر الاختبار المنشور للمسجّلين في الشُّعبة.' },
  'student-results': { code: 'PERSONAL', layout: 'chain', nodes: [['المقرّر', BookOpen], ['حساب الطالب', LockKeyhole], ['نتيجته فقط', GraduationCap]], description: 'لا يصل الطالب من حسابه إلّا إلى نتيجته الخاصة.' },
  'teacher-grades': { code: 'SECTION', layout: 'branch', nodes: [['نطاق التدريس', LockKeyhole], ['شُعبة المدرّس', Layers3], ['درجات الشُّعبة', ClipboardCheck], ['حضور الشُّعبة', UserRoundCheck]], description: 'يرى المدرّس الدرجات والحضور في نطاق الشُّعبة التي يدرّسها.' },
  'admin-reports': { code: 'AGGREGATE', layout: 'collect', nodes: [['التسجيل', UsersRound], ['المحاضرات', Presentation], ['المقرّر', BookOpen], ['تقرير تجميعي', ChartNoAxesColumn]], description: 'يجمع تقرير التسجيل مؤشرات المقرّر ولا يعرض كشف درجات الطلاب.' },
  'student-course': { code: 'ENROLLED', layout: 'branch', nodes: [['حساب الطالب', GraduationCap], ['شُعبته', LockKeyhole], ['المحاضرات', Presentation], ['المواد المنشورة', FolderOpen]], description: 'يرى الطالب محاضرات شُعبته وموادّها المنشورة.' },
  'module-student': { code: 'LEARN', layout: 'chain', nodes: [['جدولي', CalendarDays], ['محاضراتي', BookOpen], ['واجباتي', ClipboardList], ['نتائجي', GraduationCap]], description: 'يمتد يوم الطالب من الجدول والمحاضرة إلى واجباته ونتائجه.' },
  'module-teacher': { code: 'TEACH', layout: 'chain', nodes: [['شُعبتي', Layers3], ['الحضور', UserRoundCheck], ['التسليمات', FileText], ['الدرجات', ClipboardCheck]], description: 'تظل أعمال التدريس من الحضور إلى الدرجات مرتبطة بالشُّعبة المكلّف بها المدرّس.' },
  'module-admin': { code: 'OPERATE', layout: 'collect', nodes: [['التسجيل', UsersRound], ['الجداول', CalendarDays], ['المقرّرات', BookOpen], ['المؤشّرات', ChartNoAxesColumn]], description: 'تربط الإدارة المخوّلة عمليات التسجيل والجداول بالمقرّرات ومؤشّراتها.' },
  'module-campus': { code: 'CAMPUS', layout: 'collect', nodes: [['الطالب', GraduationCap], ['المدرّس', Presentation], ['الإدارة', Building2], ['سياق مشترك', Network]], description: 'تعمل الأدوار في سياق جامعي مشترك، ولكلّ دور نطاقه.' },
} as const satisfies Record<string, Diagram>;

export type AcademicDiagramSeat = keyof typeof diagrams;
type Point = readonly [x: number, y: number];
type Link = readonly [from: number, to: number];

function arrangement(layout: Diagram['layout'], count: number): { points: Point[]; links: Link[] } {
  if (layout === 'branch') return { points: [[397, 124], [244, 124], [85, 70], [85, 169]], links: [[0, 1], [1, 2], [1, 3]] };
  if (layout === 'collect') return { points: [[395, 70], [395, 169], [237, 124], [86, 124]], links: [[0, 2], [1, 2], [2, 3]] };
  const points: Point[] = Array.from({ length: count }, (_, index) => [412 - index * (344 / (count - 1)), 123]);
  return { points, links: points.slice(1).map((_, index) => [index, index + 1]) };
}

function route([x, y]: Point, [u, v]: Point) {
  const entry = x - 25;
  const exit = u + 26;
  if (y === v) return `M${entry} ${y}H${exit} m6 -5 -6 5 6 5`;
  const middle = (entry + exit) / 2;
  const turn = 9 * Math.sign(v - y);
  return `M${entry} ${y}H${middle + 9}l-9 ${turn}V${v - turn}l-9 ${turn}H${exit} m6 -5 -6 5 6 5`;
}

/** Vector drawings describe relationships; they never reproduce a product screen. */
export function AcademicDiagram({ seat, tone = 'dark', decorative = false, responsiveLegend = false }: { seat: AcademicDiagramSeat; tone?: 'dark' | 'light'; decorative?: boolean; responsiveLegend?: boolean }) {
  const id = useId();
  const { code, layout, nodes, description } = diagrams[seat];
  const { points, links } = arrangement(layout, nodes.length);
  const artwork = <svg className="terminal-academic-diagram" data-academic-diagram={seat} data-tone={tone} viewBox="0 0 480 254"
    role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-labelledby={decorative ? undefined : id} focusable="false">
    {!decorative && <title id={id}>{description}</title>}
    <g aria-hidden="true">
      <path className="terminal-academic-diagram__edge" d="M28 14H195l10 10h246v202l-14 14H294l-10-10H29l-14-14V27Z" />
      <path className="terminal-academic-diagram__guides" d="M43 48v161m98-161v161m98-161v161m98-161v161m98-161v161M30 74h420M30 124h420M30 169h420" />
      <path className="terminal-academic-diagram__marks" d="M22 39h12m-6-6v12m413 166h12m-6-6v12M162 240h78m4 0h10m4 0h7" />
      <text className="terminal-academic-diagram__code" x="240" y="218" textAnchor="middle" direction="ltr">ULARA / {code}</text>
      <g className="terminal-academic-diagram__signal">
        {links.map(([from, to]) => <path key={`${from}-${to}`} d={route(points[from]!, points[to]!)} />)}
        {nodes.map(([label, Icon], index) => {
          const [x, y] = points[index]!;
          const destination = !links.some(([from]) => from === index);
          return <g key={label} transform={`translate(${x} ${y})`} data-diagram-node={label} data-destination={destination}>
            <path className="terminal-academic-diagram__seat" d="M-14-24h28l10 10v28L14 24h-28l-10-10v-28Z" />
            <Icon x={-13} y={-13} size={26} strokeWidth={1.6} />
            <text className="terminal-academic-diagram__label" textAnchor="middle" direction="rtl" y={49}>{label}</text>
            {responsiveLegend && <text className="terminal-academic-diagram__index" textAnchor="middle" y={49}>{index + 1}</text>}
          </g>;
        })}
      </g>
    </g>
  </svg>;
  if (!responsiveLegend) return artwork;

  return <>
    <div className="terminal-academic-diagram__plate">{artwork}</div>
    <ol className="terminal-academic-diagram__legend" aria-hidden="true">
      {nodes.map(([label], index) => <li key={label}><bdi>{index + 1}</bdi>{label}</li>)}
    </ol>
  </>;
}
