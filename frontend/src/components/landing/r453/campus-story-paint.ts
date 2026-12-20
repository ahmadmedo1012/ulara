import { lerp, ramp, type XY } from './campus-choreography';
import { paintStoryStudy } from './campus-story-insets';

// The three drawings use one registration mark (the lime course diamond) and
// one section bus. The latter is shared context, not a route between accounts.
const LIME = '#ABFF02';
const PETROL = '#052424';
const PAPER = '#F0F0F0';
const MUTED = '#A9C2B9';
const GUIDE = 'rgba(240, 240, 240, .21)';

type Glyph = 'campus' | 'faculty' | 'department' | 'program' | 'course' | 'people' | 'clock' | 'work' | 'student' | 'teacher' | 'admin';
const GLYPHS: Record<Glyph, readonly (readonly XY[])[]> = {
  campus: [[[-9, -3], [0, -9], [9, -3], [-9, -3]], [[-9, 8], [9, 8]], [[-6, -1], [-6, 6]], [[0, -1], [0, 6]], [[6, -1], [6, 6]]],
  faculty: [[[-9, 8], [-9, -2], [-2, -2], [-2, -8], [6, -8], [6, 1], [9, 1], [9, 8], [-9, 8]], [[1, -4], [3, -4]], [[-6, 2], [-3, 2]], [[1, 2], [3, 2]]],
  department: [[[-8, -8], [-2, -8], [-2, -2], [-8, -2], [-8, -8]], [[2, -8], [8, -8], [8, -2], [2, -2], [2, -8]], [[-8, 2], [-2, 2], [-2, 8], [-8, 8], [-8, 2]], [[2, 2], [8, 2], [8, 8], [2, 8], [2, 2]]],
  program: [[[-9, -6], [0, -10], [9, -6], [0, -2], [-9, -6]], [[-9, -1], [0, 3], [9, -1]], [[-9, 4], [0, 8], [9, 4]]],
  course: [[[0, -9], [9, 0], [0, 9], [-9, 0], [0, -9]], [[0, -3], [0, 3]], [[-3, 0], [3, 0]]],
  people: [[[-8, -4], [-5, -7], [-2, -4], [-5, -1], [-8, -4]], [[2, -4], [5, -7], [8, -4], [5, -1], [2, -4]], [[-10, 7], [-10, 4], [-5, 1], [0, 4], [0, 7]], [[0, 7], [0, 4], [5, 1], [10, 4], [10, 7]]],
  clock: [[[-9, -8], [9, -8], [9, 8], [-9, 8], [-9, -8]], [[-9, -3], [9, -3]], [[-4, 1], [-1, 1]], [[2, 1], [5, 1]], [[-4, 5], [-1, 5]]],
  work: [[[-7, -9], [2, -9], [7, -4], [7, 9], [-7, 9], [-7, -9]], [[1, -9], [1, -3], [7, -3]], [[-3, 1], [3, 1]], [[-3, 5], [3, 5]]],
  student: [[[-10, -2], [0, -7], [10, -2], [0, 3], [-10, -2]], [[-6, 1], [-6, 5], [0, 8], [6, 5], [6, 1]], [[10, -2], [10, 4]]],
  teacher: [[[-9, -7], [9, -7], [9, 5], [-9, 5], [-9, -7]], [[0, 5], [0, 9]], [[-5, 9], [5, 9]], [[-5, 1], [-1, -2], [2, 0], [5, -4]]],
  admin: [[[-9, 8], [9, 8]], [[-7, 8], [-7, -2], [-3, -2], [-3, 8]], [[-2, 8], [-2, -7], [2, -7], [2, 8]], [[3, 8], [3, -4], [7, -4], [7, 8]]],
};

const LEVELS = [
  { text: 'الجامعة', code: '01 · UNI', glyph: 'campus' },
  { text: 'الكلية', code: '02 · FAC', glyph: 'faculty' },
  { text: 'القسم', code: '03 · DEP', glyph: 'department' },
  { text: 'البرنامج', code: '04 · PRG', glyph: 'program' },
  { text: 'المقرّر', code: '05 · CRS', glyph: 'course' },
] as const;
const ENGINE = [
  { text: 'التدريس', rows: ['المدرّسون', 'الطلبة'], glyph: 'people', code: 'PEOPLE', study: 'section' },
  { text: 'اللقاءات', rows: ['الجدول والمحاضرات', 'الحضور'], glyph: 'clock', code: 'SESSIONS', study: 'schedule' },
  { text: 'التعلّم والتقييم', rows: ['المواد والواجبات', 'الامتحانات'], glyph: 'work', code: 'COURSEWORK', study: 'coursework' },
] as const;
const ROLES = [
  { text: 'الطالب', rows: ['نشاطه الدراسي', 'نتائجه الشخصية'], glyph: 'student', code: 'SELF', study: 'personal' },
  { text: 'عضو هيئة التدريس', rows: ['شُعبه المكلّف بها', 'الحضور والتقييم'], glyph: 'teacher', code: 'ASSIGNED', study: 'assigned' },
  { text: 'الإدارة', rows: ['عمليات المؤسسة', 'تقارير ضمن الصلاحية'], glyph: 'admin', code: 'INSTITUTION', study: 'institution' },
] as const;

export function paintUniversityStory(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, mono: string, sans: string, still: boolean, hall?: readonly XY[]) {
  const narrow = w < 570;
  const short = !still && h < 625;
  const kind = p >= 2 / 3 ? 2 : p >= 1 / 3 ? 1 : 0;
  const centre = w / 2;
  const span = Math.min(narrow ? w - 28 : w * .66, 940);
  const width = Math.min(span / 3 - (narrow ? 8 : 25), 222);
  const phase = still ? Number(kind === 2) : ramp(p, .62, .76);
  const heights = still
    ? [36, 94, h - 78]
    : [h * (short ? .24 : narrow ? .235 : .29), h * (short ? .385 : .416) - phase * 8, h * (short ? .535 : .54)];
  const [coreY, busY, leafY] = heights as [number, number, number];
  const hierarchyY = still ? h * .285 : h * (short ? .265 : narrow ? .266 : .275);

  const line = (points: readonly XY[], color = GUIDE, stroke = 1) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.lineWidth = stroke;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  const glyph = (name: Glyph, x: number, y: number, size: number, color = PAPER) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    GLYPHS[name].forEach((trail) => line(trail, color, 1.15 / size));
    ctx.restore();
  };
  const label = (body: string, x: number, y: number, size: number, technical = false, color = PAPER) => {
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.direction = technical ? 'ltr' : 'rtl';
    ctx.font = `${technical ? 500 : 600} ${size}px ${technical ? mono : sans}`;
    ctx.fillStyle = color; ctx.fillText(body, x, y);
  };
  const cross = (x: number, y: number, color = GUIDE, size = 4) => {
    line([[x - size, y], [x + size, y]], color); line([[x, y - size], [x, y + size]], color);
  };
  // A connected stroke develops strictly with scroll distance. No independent
  // clock or repeating travel that suggests data transfer between the roles.
  const trace = (points: readonly XY[], t: number, highlight: boolean) => {
    line(points, 'rgba(240,240,240,.26)');
    if (!highlight || t <= 0) return;
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i]![0], y - points[i]![1]));
    let rest = lengths.reduce((sum, length) => sum + length, 0) * t;
    const active: XY[] = [points[0]!];
    for (let i = 0; i < lengths.length && rest > 0; i++) {
      const a = points[i]!, b = points[i + 1]!, length = lengths[i]!;
      const fraction = Math.min(1, rest / (length || 1));
      active.push([lerp(a[0], b[0], fraction), lerp(a[1], b[1], fraction)]);
      rest -= length;
    }
    line(active, 'rgba(171,255,2,.71)', 1.15);
    const [x, y] = active.at(-1)!;
    ctx.fillStyle = LIME; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  };
  const tile = (x: number, y: number, tw: number, th: number, active = false) => {
    const l = x - tw / 2, r = x + tw / 2, t = y - th / 2, b = y + th / 2;
    const cut = 6;
    ctx.beginPath(); ctx.moveTo(l, t + cut); ctx.lineTo(l + cut, t);
    ctx.lineTo(r, t); ctx.lineTo(r, b - cut); ctx.lineTo(r - cut, b); ctx.lineTo(l, b); ctx.closePath();
    ctx.fillStyle = active ? '#153837' : PETROL; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = active ? 'rgba(171,255,2,.75)' : 'rgba(240,240,240,.40)'; ctx.stroke();
  };

  ctx.save();
  const planAlpha = still ? Number(kind > 0) : ramp(p, .315, .435);
  if (planAlpha > 0) {
    // The projected terrain resolves into an orthogonal survey, with coarser
    // registration marks that survive down to the phone viewport.
    ctx.globalAlpha = planAlpha;
    const hStep = narrow ? 22 : 36, vStep = narrow ? 22 : 36;
    const top = still ? 8 : Math.max(80, coreY - 47);
    const bottom = still ? h - 6 : leafY + (narrow ? 100 : 89);
    const left = Math.max(12, centre - span / 2 - 47), right = w - left;
    for (let y = top; y <= bottom; y += vStep) line([[left, y], [right, y]], 'rgba(240,240,240,.08)');
    for (let x = centre % hStep; x <= right; x += hStep) if (x >= left) line([[x, top], [x, bottom]], 'rgba(240,240,240,.08)');
    for (const x of [left, right]) for (const y of [top, bottom]) cross(x, y);
  }

  const hierarchyAlpha = still ? Number(kind === 0) : 1 - ramp(p, .275, .393);
  const hallReveal = still ? .97 : ramp(p, .14, .232) * (1 - ramp(p, .275, .364));
  if (hall?.length === 4 && hallReveal > .01) {
    ctx.save(); ctx.globalAlpha = hallReveal;
    const hallCentre = hall.reduce(([ax, ay], [px, py]): XY => [ax + px / 4, ay + py / 4], [0, 0]);
    const roofX = Math.min(w - 18, Math.max(18, hallCentre[0]));
    const roofY = Math.min(h * .51, Math.max(hierarchyY + 49, hallCentre[1]));
    const plateX = centre - (narrow ? span * .21 : span * .26);
    const plateY = still ? h * .72 : h * (short ? .51 : .534);
    const studyScale = Math.min(narrow ? .87 : 1.26, still ? .85 : h * .0019);
    const branchX = centre - 2 * span / LEVELS.length;
    ctx.setLineDash([3, 4]);
    line([[branchX, hierarchyY + 42], [branchX, plateY - 8], [plateX - 47 * studyScale, plateY - 8]], MUTED);
    ctx.setLineDash([]);
    const closed = [...hall, hall[0]!];
    trace(closed, still ? 1 : ramp(p, .14, .245), true);
    trace([[roofX, roofY], [roofX, plateY], [plateX + 48 * studyScale, plateY]], hallReveal, true);
    cross(roofX, roofY, LIME, 5);
    paintStoryStudy(ctx, 'section', plateX, plateY, studyScale, 1, still ? 1 : ramp(p, .16, .26));
    label('قاعة تدريس', plateX, plateY + 26 * studyScale + (narrow ? 10 : 13), narrow ? 11 : 14, false, PAPER);
    ctx.restore();
  }
  if (hierarchyAlpha > 0) {
    ctx.globalAlpha = hierarchyAlpha;
    const spacing = span / LEVELS.length;
    // Register the hierarchy as one drawing, rather than five floating labels.
    const baseline = hierarchyY + (narrow ? 39 : 47);
    const left = centre - span / 2, right = centre + span / 2;
    line([[left, baseline], [right, baseline]], 'rgba(240,240,240,.55)');
    cross(left, baseline, PAPER, 3); cross(right, baseline, PAPER, 3);
    const tw = Math.floor(spacing - (narrow ? 7 : 13));
    const th = narrow ? 57 : 71;
    const xs = LEVELS.map((_, i) => centre + (2 - i) * spacing);
    xs.slice(0, -1).forEach((x, i) => {
      const next = xs[i + 1]!, mid = (x + next) / 2;
      trace([[x - tw / 2, hierarchyY], [next + tw / 2, hierarchyY]], still ? 1 : ramp(p, i * .029, .115 + i * .029), true);
      line([[mid + 2, hierarchyY - 2], [mid - 1, hierarchyY], [mid + 2, hierarchyY + 2]], LIME);
    });
    LEVELS.forEach(({ text, code, glyph: mark }, i) => {
      const x = xs[i]!;
      line([[x, baseline - 4], [x, baseline + 4]], i === 4 ? LIME : PAPER);
      if (i === 4) return;
      tile(x, hierarchyY, tw, th);
      glyph(mark, x, hierarchyY - (narrow ? 15 : 19), narrow ? .65 : .86, MUTED);
      label(text, x, hierarchyY + (narrow ? 3 : 2), narrow ? 13 : 17);
      label(code, x, hierarchyY + (narrow ? 19 : 23), narrow ? 8 : 10, true, MUTED);
    });
  }

  ctx.globalAlpha = still ? 1 : Math.max(planAlpha, hierarchyAlpha);
  const unfold = still ? Number(kind > 0) : ramp(p, .254, .421);
  const x = lerp(centre - 2 * span / LEVELS.length, centre, unfold);
  const y = lerp(hierarchyY, coreY, unfold);
  const cw = lerp(span / LEVELS.length - (narrow ? 7 : 13), narrow ? 104 : 152, unfold);
  tile(x, y, cw, narrow ? 57 : 71, true);
  glyph('course', x, y - (narrow ? 15 : 19), narrow ? .79 : 1, LIME);
  label('المقرّر', x, y + (narrow ? 3 : 2), narrow ? 14 : 18);
  label('05 · CRS', x, y + (narrow ? 19 : 23), narrow ? 8 : 10, true, LIME);

  if (planAlpha > 0) {
    ctx.globalAlpha = planAlpha;
    const network = still ? 1 : ramp(p, .35, .57);
    const heads = [centre + span / 3, centre, centre - span / 3];
    trace([[x, y + (narrow ? 29 : 36)], [centre, busY - 15]], network, true);
    const transferY = lerp(busY + 20, Math.min(busY + 31, leafY - 52), phase);
    // The same section branches into academic work or three scoped views.
    trace([[centre, busY + 13], [centre, transferY]], network, true);
    heads.forEach((head, i) => {
      const turn = lerp(head, head + Math.sign(centre - head) * (narrow ? 10 : 20), phase);
      const gap = lerp(0, narrow ? 10 : 14, phase);
      trace([[centre, transferY], [turn, transferY], [head, transferY + gap], [head, leafY - 12]],
        network * (1 - ramp(phase, .0, .52)) * (1 - i * .07), true);
      if (phase < .4 || i === 1) cross(turn, transferY, MUTED, 3);
    });
    tile(centre, busY, narrow ? 98 : 133, 28);
    label('الشُّعبة', centre, busY, narrow ? 13 : 15);

    const render = (entries: typeof ENGINE | typeof ROLES, role: boolean, opacity: number) => {
      if (opacity < .01) return;
      ctx.globalAlpha = planAlpha * opacity;
      entries.forEach(({ text, rows, glyph: mark, code, study }, i) => {
        const cx = heads[i]!;
        const offset = role ? 0 : -6 * phase;
        const ly = leafY + offset;
        const reveal = still ? 1 : role
          ? ramp(p, .72 + .022 * i, .88 + .021 * i)
          : ramp(p, .405 + .027 * i, .551 + .022 * i);
        // More than a callout: each terminal shows its own process or scoped view.
        // Fit in the leader's vertical space, keeping the original text below it.
        const studyTop = transferY + (role ? narrow ? 13 : 17 : 5);
        const studyBottom = ly - 16;
        const studyScale = Math.min(narrow ? .87 : 1.24, (width - 9) / 96, (studyBottom - studyTop) / 52);
        paintStoryStudy(ctx, study, cx, (studyTop + studyBottom) / 2, studyScale, reveal, reveal);
        const small = narrow && w < 350;
        const top = ly - 12, bottom = ly + (still ? 69 : 80);
        const l = cx - width / 2, r = cx + width / 2;
        if (role) {
          // Visibly separate access scopes. No horizontal edges connect them.
          ctx.fillStyle = PETROL; ctx.fillRect(l, top, width, bottom - top);
          const gate = narrow ? 9 : 13;
          const corner = narrow ? 5 : 9;
          const hatch = narrow ? 3 : 4;
          line([[cx - gate, top], [l + corner, top], [l, top + corner], [l, bottom], [cx - gate, bottom]], MUTED);
          line([[cx + gate, top], [r - corner, top], [r, top + corner], [r, bottom], [cx + gate, bottom]], MUTED);
          line([[cx - gate, bottom - hatch], [cx - gate, bottom + hatch]], GUIDE);
          line([[cx + gate, bottom - hatch], [cx + gate, bottom + hatch]], GUIDE);
          // The small gate marks the view boundary, not a lock or an action.
          line([[cx - gate, top - 4], [cx - gate, top + 4]], LIME);
          line([[cx + gate, top - 4], [cx + gate, top + 4]], LIME);
        } else {
          line([[l, ly], [cx - 17, ly]], GUIDE); line([[cx + 17, ly], [r, ly]], GUIDE);
          cross(l, ly, GUIDE, 3); cross(r, ly, GUIDE, 3);
        }
        ctx.fillStyle = PETROL; ctx.fillRect(cx - 14, ly - 11, 28, 22);
        glyph(mark, cx, ly, narrow ? .86 : 1.02, role ? PAPER : MUTED);
        const titleSize = small ? 11.25 : narrow ? 13 : 17;
        const bodySize = small ? 10.2 : narrow ? 11.75 : 14;
        label(text, cx, ly + 22, titleSize);
        rows.forEach((row, rowIndex) => label(row, cx, ly + 39 + rowIndex * (narrow || still ? 14 : 17), bodySize, false, PAPER));
        if (!still) label(code, cx, ly + 73, narrow ? 7.8 : 9, true, MUTED);
      });
    };
    render(ENGINE, false, still ? Number(kind === 1) : 1 - ramp(phase, 0, .58));
    render(ROLES, true, still ? Number(kind === 2) : ramp(phase, .36, 1));
  }
  ctx.restore();
}
