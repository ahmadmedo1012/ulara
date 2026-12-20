import { useId, type CSSProperties } from 'react';
import type { AcademicDiagramSeat } from '../AcademicDiagram';

const legends = {
  structure: ['الهيكل الأكاديمي', 'يرتبط المقرّر بقسمه، والقسم بكليته ضمن الجامعة.'],
  'admin-offering': ['فتح الشُّعبة', 'تربط الإدارة المخوّلة شُعبة الفصل بالمقرّر، وتحدّد المدرّس والسعة والقاعة.'],
  'teacher-attendance': ['حضور الجلسة', 'يسجّل المدرّس حضور طلاب شُعبته في الجلسة.'],
  'student-schedule': ['موعد الجلسة', 'يصل الطالب من جدوله إلى موعد الجلسة وقاعتها عند تحديدها.'],
  'student-lectures': ['المحاضرة', 'يرى الطالب المحاضرات المنشورة لشُعبته.'],
  'student-materials': ['مواد الشُّعبة', 'يصل الطالب إلى الملفات المنشورة لشُعبته.'],
  'teacher-assignments': ['مسار التسليم', 'ينتقل الواجب المنشور من تسليم الطالب إلى التصحيح لدى مدرّس شُعبته.'],
  'student-exams': ['اختبار منشور', 'يظهر الاختبار المنشور للمسجّلين في الشُّعبة.'],
  'student-course': ['الطالب المسجّل', 'يرى الطالب محاضرات شُعبته وموادّها المنشورة.'],
  'admin-course': ['سجلّ المؤسّسة', 'تراجع الإدارة المخوّلة سجل المقرّرات في نطاق مؤسستها.'],
  'student-results': ['نتيجة شخصية', 'لا يصل الطالب من حسابه إلّا إلى نتيجته الخاصة.'],
  'teacher-grades': ['الشُّعبة المكلّف بها', 'يرى المدرّس الدرجات والحضور في نطاق الشُّعبة التي يدرّسها.'],
  'admin-reports': ['تقرير تجميعي', 'يجمع تقرير التسجيل مؤشرات المقرّر ولا يعرض كشف درجات الطلاب.'],
} as const satisfies Partial<Record<AcademicDiagramSeat, readonly [string, string]>>;

export type StoryDrawingSeat = keyof typeof legends;
const page = 'M0 0h38l14 14v59H0zM38 0v14h14M10 25h31m-31 10h25m-25 10h31m-31 10h18';
const section = 'M0 0l45-22 45 22-45 22zM0 0v12l45 22 45-22V0M0 12v12l45 22 45-22V12';
const cross = 'M-6 0h12M0-6v12';
const lock = 'M-10 0h20v14h-20zM-5 0v-5a5 5 0 0 1 10 0v5M0 6v3';

function FigurePlan({ seat }: { seat: StoryDrawingSeat }) {
  switch (seat) {
    case 'structure':
    case 'admin-course':
      return <>
        <path className="story-draft-hatch" d="M354 90l67-41 68 41-68 41zM354 90v55l67 39 68-39V90" />
        <path d="M354 90l67 41 68-41M421 131v53M367 105v31l38 22m70-53v31l-38 22M421 62l47 28-47 28-47-28z" />
        <path className="story-draft-line" d="M350 119h-46v-48h-78m78 48v68h-78m0-116h-22v27h-62m84 89h-22v-27h-62m0-31h-28v34H58" />
        <path className="story-draft-fill" d="M142 82l38-18 38 18-38 18zM142 82v18l38 18 38-18V82M142 153l38-18 38 18-38 18zM142 153v18l38 18 38-18v-18" />
        {seat === 'structure' ? <path className="story-draft-hit" d="M58 143l37-18 19 9v35l-38 18-18-8zM58 143l18 8 38-17m-38 17v36" />
          : <path className="story-draft-hit" d="M56 120h38l16 16v55H56zM94 120v16h16M67 150h30m-30 12h23m-23 12h30" />}
      </>;
    case 'admin-offering':
      return <>
        <path className="story-draft-fill" transform="translate(374 109)" d={section} />
        <path className="story-draft-line" d="M372 128H305m-89 0h-42v-51h-59m59 51v61h-59m59-61h-59" />
        <path className="story-draft-hatch" d="M220 86l45-26 45 26v66l-45 26-45-26z" />
        <path d="M220 86l45 26 45-26m-45 26v66M235 96v45l15 9m45-54v45l-15 9" />
        <path className="story-draft-hit" d="M57 64h58v32H57zm0 51h58v32H57zm0 59h58v32H57z" />
        <path d="M67 80h9m8 0h21M67 131h9m8 0h21m-38 59h9m8 0h21" />
      </>;
    case 'teacher-attendance':
    case 'student-schedule':
      return <>
        <path className="story-draft-fill" d="M301 62h158l14 14v131H301zM301 94h172M319 52v25m32-25v25M329 108v81m30-81v81m28-81v81m30-81v81m28-81v81M313 121h146m-146 30h146m-146 30h146" />
        <path className="story-draft-hit" d="M360 122h25v28h-25zm58 29h26v28h-26z" />
        <path className="story-draft-line" d="M341 169h-71l-31-27h-90" />
        {seat === 'teacher-attendance' ? <>
          <path className="story-draft-hatch" d="M70 76h116v133H70z" />
          <path d="M87 103h80m-80 27h80m-80 27h80m-80 27h80" />
          <path className="story-draft-hit" d="M119 98l5 5 8-9m-13 59 5 5 8-9" />
        </> : <>
          <path className="story-draft-hatch" d="M71 94h112v98H71z" />
          <circle cx="127" cy="142" r="31" />
          <path className="story-draft-hit" d="M127 120v23l16 10" />
        </>}
      </>;
    case 'student-course':
    case 'student-materials':
    case 'student-lectures':
      return <>
        <path className="story-draft-hatch" d="M290 84l85-37 82 37v79l-82 38-85-38z" />
        <path d="M290 84l85 42 82-42m-82 42v75M312 108l23 12v33l-23-12zm86 12 31-15v31l-31 15z" />
        <path className="story-draft-line" d="M294 141h-60l-31 34h-31m62-34-29-39h-33" />
        <path className={seat === 'student-materials' ? 'story-draft-hit' : 'story-draft-fill'} transform="translate(98 138)" d={page} />
        <path className={seat === 'student-lectures' ? 'story-draft-hit' : 'story-draft-fill'} d="M73 59h100v61H73zM123 120v12m-22 0h44M115 77l21 12-21 12z" />
        {seat === 'student-course' && <path className="story-draft-hit" transform="translate(245 142)" d={lock} />}
      </>;
    case 'teacher-assignments':
    case 'student-exams':
      return <>
        <path className="story-draft-hatch" d="M45 83h426v112H45z" />
        <path className="story-draft-line" d="M388 145h-74m-90 0h-84" />
        <path className="story-draft-fill" transform="translate(390 100)" d={page} />
        {seat === 'teacher-assignments' ? <>
          <path className="story-draft-fill" d="M224 112h90v58h-90zM224 112l45 33 45-33m-90 58 31-30m59 30-31-30" />
          <path className="story-draft-hit" d="M76 108h62v64H76zM91 140l12 12 21-26" />
        </> : <>
          <path className="story-draft-fill" d="M237 97h62v84h-62zM250 114h35m-35 13h35m-35 13h35m-35 13h35m-35 13h20" />
          <path className="story-draft-hit" d="M76 135h62v37H76zm10 0v-9a21 21 0 0 1 42 0v9m-21 12v12" />
        </>}
      </>;
    default: {
      const student = seat === 'student-results';
      const teacher = seat === 'teacher-grades';
      return <>
        <path className="story-draft-hatch" d="M389 83l45-26 46 26v83l-46 26-45-26z" />
        <path d="M389 83l45 26 46-26m-46 26v83m-35-56 22 13m22 1 25-15" />
        <path className="story-draft-line" d="M397 130H291m-44 0h-57" />
        <path className="story-draft-boundary" d="M269 48v63m0 38v66" />
        <path className="story-draft-hit" transform="translate(269 123)" d={lock} />
        {student ? <>
          <path className="story-draft-fill" d="M71 79h85l24 24v103H71zm85 0v24h24M91 122h68m-68 14h43m-43 14h68" />
          <circle className="story-draft-hit" cx="143" cy="175" r="13" />
          <path d="M138 175l4 4 7-9" />
        </> : teacher ? <>
          <path className="story-draft-fill" d="M59 75h129v128H59zM59 108h129m-129 29h129m-129 27h129M85 108v95m39-95v95m31-95v95" />
          <path className="story-draft-hit" d="M100 120l5 5 8-9m22 33 5 5 8-9m-48 31 5 5 8-9" />
        </> : <>
          <path className="story-draft-fill" d="M60 188l69-36 58 29-69 35zM60 163l69-36 58 29-69 35zM60 138l69-36 58 29-69 35z" />
          <path className="story-draft-hit" d="M86 106l43-22 32 17-43 22z" />
          <path d="M100 106l18-9 19 9m-19-9v-14" />
        </>}
      </>;
    }
  }
}

function RolePlan({ seat }: { seat: StoryDrawingSeat }) {
  if (seat === 'student-results' || seat === 'teacher-grades' || seat === 'admin-reports') return <FigurePlan seat={seat} />;
  return <>
    <path className="story-draft-hatch" d="M389 83l45-26 46 26v83l-46 26-45-26z" />
    <path d="M389 83l45 26 46-26m-46 26v83m-35-56 22 13m22 1 25-15" />
    <path className="story-draft-line" d="M389 130H291m-44 0h-48" />
    <path className="story-draft-boundary" d="M269 48v63m0 38v66" />
    <path className="story-draft-hit" transform="translate(269 123)" d={lock} />
    {seat === 'student-course' ? <>
      <path className="story-draft-fill" d="M56 82h142v105H56zM127 82v105M67 153h48m-48 13h34m38-63h48m-48 13h37m-37 14h48m-48 14h30" />
      <path className="story-draft-hit" d="M79 102l24 14-24 14z" />
    </> : seat === 'teacher-attendance' ? <>
      <path className="story-draft-fill" d="M55 77h144v127H55zM55 104h144M55 128h144m-144 24h144m-144 24h144M88 104v100" />
      <path className="story-draft-hit" d="M65 115l5 5 9-11m-14 31 5 5 9-11m-14 54 5 5 9-11" />
    </> : <>
      <path className="story-draft-fill" d="M57 104h136v86H57zM57 104l18-24h100l18 24M57 147h136m-91-22h46m-46 43h46" />
      <path className="story-draft-hit" transform="translate(193 183)" d={cross} />
    </>}
  </>;
}

/** Conceptual linework; shapes illustrate relationships, not counts or sample grades. */
export function StoryDrawing({ seat, role = false }: { seat: StoryDrawingSeat; role?: boolean }) {
  const id = useId();
  const [notation, description] = legends[seat];
  return <svg className="story-draft" viewBox="0 0 520 275" role="img" aria-labelledby={id} data-academic-diagram={seat} focusable="false">
    <title id={id}>{description}</title>
    <defs>
      <pattern id={`${id}-grid`} width="20" height="20" patternUnits="userSpaceOnUse"><path className="story-draft-grid" d="M0 20V0h20" /></pattern>
      <pattern id={`${id}-hatch`} width="8" height="8" patternUnits="userSpaceOnUse"><path className="story-draft-grid" d="M-1 1l2-2m0 8 8-8m-2 9 2-2" /></pattern>
    </defs>
    <g aria-hidden="true" style={{ '--story-draft-pattern': `url(#${id}-hatch)` } as CSSProperties}>
      <path fill={`url(#${id}-grid)`} className="story-draft-edge" d="M13 26 25 14h222l14 12h246v224l-12 12H282l-14-12H13z" />
      <path className="story-draft-cross" d={cross} transform="translate(31 33)" />
      <path className="story-draft-cross" d={cross} transform="translate(489 240)" />
      <path className="story-draft-grid" d="M38 227h442m-442-6v12m12-9v6m12-6v6m384-6v6m12-6v6m12-9v12" />
      <text className="story-draft-caption" x="475" y="246" direction="rtl">{notation}</text>
      <g className="story-draft-figure">{role ? <RolePlan seat={seat} /> : <FigurePlan seat={seat} />}</g>
    </g>
  </svg>;
}
