import { lerp, ramp, type XY } from './campus-choreography';
import { paintStoryStudy } from './campus-story-insets';

// The three drawings use one registration mark (the lime course diamond) and
// one section bus. The latter is shared context, not a route between accounts.
const LIME = '#ABFF02';
const PETROL = '#052424';
const PAPER = '#F0F0F0';
const MUTED = '#A9C2B9';
const GUIDE = 'rgba(240, 240, 240, .21)';

type Glyph = 'campus' | 'faculty' | 'department' | 'program' | 'course';
const GLYPHS: Record<Glyph, readonly (readonly XY[])[]> = {
  campus: [[[-9, -3], [0, -9], [9, -3], [-9, -3]], [[-9, 8], [9, 8]], [[-6, -1], [-6, 6]], [[0, -1], [0, 6]], [[6, -1], [6, 6]]],
  faculty: [[[-9, 8], [-9, -2], [-2, -2], [-2, -8], [6, -8], [6, 1], [9, 1], [9, 8], [-9, 8]], [[1, -4], [3, -4]], [[-6, 2], [-3, 2]], [[1, 2], [3, 2]]],
  department: [[[-8, -8], [-2, -8], [-2, -2], [-8, -2], [-8, -8]], [[2, -8], [8, -8], [8, -2], [2, -2], [2, -8]], [[-8, 2], [-2, 2], [-2, 8], [-8, 8], [-8, 2]], [[2, 2], [8, 2], [8, 8], [2, 8], [2, 2]]],
  program: [[[-9, -6], [0, -10], [9, -6], [0, -2], [-9, -6]], [[-9, -1], [0, 3], [9, -1]], [[-9, 4], [0, 8], [9, 4]]],
  course: [[[0, -9], [9, 0], [0, 9], [-9, 0], [0, -9]], [[0, -3], [0, 3]], [[-3, 0], [3, 0]]],
};

const LEVELS = [
  { text: 'الجامعة', code: '01 · UNI', glyph: 'campus' },
  { text: 'الكلية', code: '02 · FAC', glyph: 'faculty' },
  { text: 'القسم', code: '03 · DEP', glyph: 'department' },
  { text: 'البرنامج', code: '04 · PRG', glyph: 'program' },
  { text: 'المقرّر', code: '05 · CRS', glyph: 'course' },
] as const;
// Each operational stream belongs to the section. Results feed an individual
// record; they do not flow into the teacher or administration lenses.
const STREAMS = [
  { text: 'المحاضرات والحضور', caption: 'المدرّس والطلبة', study: 'schedule' },
  { text: 'المواد والواجبات', caption: 'الواجبات والتسليمات', study: 'coursework' },
] as const;
const ROLES = [
  { text: 'الطالب', rows: ['جدوله ومقرّراته', 'واجباته ونتائجه'], code: 'SELF', study: 'personal' },
  { text: 'المدرّس', rows: ['شُعبه فقط', 'الحضور والتقييم'], code: 'ASSIGNED', study: 'assigned' },
  { text: 'الإدارة', rows: ['الهيكل والتسجيل', 'تقارير مؤسسية'], code: 'INSTITUTION', study: 'institution' },
] as const;

export function paintUniversityStory(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, mono: string, sans: string, still: boolean, hall?: readonly XY[]) {
  const narrow = w < 570;
  const short = !still && h < 625;
  const compact = short && h < 500 && w >= 560;
  const kind = p >= 2 / 3 ? 2 : p >= 1 / 3 ? 1 : 0;
  const centre = w / 2;
  const span = Math.min(narrow ? w - 28 : w * .66, 940);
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
  // The receiving plate enters exactly where the campus survey recedes. The
  // same course diamond, baseline and section stay on screen across all cuts.
  const open = still ? Number(kind > 0) : ramp(p, .274, .411);
  const planX = centre + (compact ? -w * .194 * open : 0);
  const planWidth = Math.min(compact ? w * .5 : narrow ? w - 28 : w * .68, 1010);
  const top = still ? 8 : compact ? h * .29 : Math.max(narrow ? 115 : 177, h * .202);
  const bottom = still ? h - 9 : compact ? h * .92 : h * (short ? .685 : narrow ? .692 : .632);
  const depth = bottom - top;
  const left = planX - planWidth / 2, right = planX + planWidth / 2;
  const sectionY = top + depth * .26;
  const coreY = top + depth * .09;
  const branchY = top + depth * .39;
  const wire = (points: readonly XY[], progress: number) => {
    if (progress <= 0) return;
    trace(points, progress, true);
  };
  if (open > 0 && depth > 0) {
    ctx.globalAlpha = open;
    const step = narrow || compact ? 17 : 30;
    // Orthogonal section register. Side notches indicate its drafting bounds.
    ctx.save();
    ctx.globalAlpha *= .77;
    ctx.fillStyle = PETROL;
    ctx.fillRect(left, top, planWidth, depth);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(left, top, planWidth, depth); ctx.clip();
    for (let y = top; y <= bottom; y += step) line([[left, y], [right, y]], 'rgba(240,240,240,.075)');
    for (let x = planX - Math.floor(planWidth / 2 / step) * step; x <= right; x += step) line([[x, top], [x, bottom]], 'rgba(240,240,240,.075)');
    ctx.restore();
    const cut = narrow || compact ? 8 : 16;
    const bounds: readonly XY[] = [[left + cut,top],[right - cut,top],[right,top + cut],[right,bottom - cut],[right - cut,bottom],[left + cut,bottom],[left,bottom - cut],[left,top + cut],[left + cut,top]];
    line(bounds, GUIDE);
    cross(left + cut, top, MUTED, 3); cross(right - cut, bottom, MUTED, 3);
    if (hall?.length === 4 && !still) {
      // The roof corners spread towards the new plate as its grid resolves.
      const lift = ramp(p, .28, .418);
      ctx.globalAlpha = ramp(p,.273,.311) * (1 - ramp(p,.338,.42));
      const corners: readonly XY[] = [[left,bottom],[right,bottom],[right,top],[left,top]];
      const lifted = hall.map(([hx,hy],i): XY => [lerp(hx,corners[i]![0],lift),lerp(hy,corners[i]![1],lift)]);
      trace([...lifted,lifted[0]!], lift, true);
    }
  }

  const hierarchyAlpha = still ? Number(kind === 0) : 1 - ramp(p, .28, .378);
  const hallReveal = still ? .97 : ramp(p, .115, .219) * (1 - ramp(p, .274, .411));
  if (hall?.length === 4 && hallReveal > .01) {
    ctx.save(); ctx.globalAlpha = hallReveal;
    const hallCentre = hall.reduce(([ax, ay], [px, py]): XY => [ax + px / 4, ay + py / 4], [0, 0]);
    const roofX = Math.min(w - 18, Math.max(18, hallCentre[0]));
    const roofY = Math.min(h * .51, Math.max(hierarchyY + 49, hallCentre[1]));
    const plateX = lerp(centre - (narrow ? span * .23 : span * .27), planX, open);
    const plateY = still ? h * .724 : lerp(h * (short ? .54 : .55), sectionY, open);
    const studyScale = Math.min(narrow ? 1.25 : 2.28, still ? h * .0044 : h * .0028) * (1 - open * .28);
    const branchX = centre - 2 * span / LEVELS.length;
    ctx.setLineDash([3, 4]);
    line([[branchX, hierarchyY + 42], [branchX, plateY - 8], [plateX - 47 * studyScale, plateY - 8]], MUTED);
    ctx.setLineDash([]);
    const closed = [...hall, hall[0]!];
    trace(closed, still ? 1 : ramp(p, .14, .245), true);
    trace([[roofX, roofY], [roofX, plateY], [plateX + 48 * studyScale, plateY]], still ? 1 : ramp(p, .155, .274), true);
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
    // A selected path through a larger hierarchy, not five peer cards. The
    // dim branches belong to their own parents; the lime path leads to the
    // course connected to the real lecture block surveyed below.
    const branch = still ? 1 : ramp(p, .071, .231);
    if (branch > 0) {
      for (const [ix, side] of [[0, 1], [1, 1], [2, 1], [3, 1]] as const) {
        const x = xs[ix]!;
        const distance = narrow ? 16 : 23;
        const foot = baseline + (narrow ? 19 : 27) + ix % 2 * 5;
        ctx.globalAlpha = hierarchyAlpha * branch * .74;
        line([[x,baseline],[x,foot],[x + side * distance,foot]], MUTED);
        line([[x,foot],[x - side * distance,foot]], MUTED);
        cross(x + side * distance, foot, PAPER, 2);
        cross(x - side * distance, foot, PAPER, 2);
      }
    }
    ctx.globalAlpha = hierarchyAlpha;
    LEVELS.forEach(({ text, code, glyph: mark }, i) => {
      const x = xs[i]!;
      line([[x, baseline - 4], [x, baseline + 4]], i === 4 ? LIME : PAPER);
      if (i === 4) return;
      tile(x, hierarchyY, tw, th);
      glyph(mark, x, hierarchyY - (narrow ? 12 : 19), narrow ? .65 : .86, MUTED);
      label(text, x, hierarchyY + (narrow ? 11 : 2), narrow ? 13 : 17);
      if (!narrow) label(code, x, hierarchyY + 23, 10, true, MUTED);
    });
  }

  if (kind === 0 || !still) {
    ctx.globalAlpha = still ? 1 : Math.max(open, hierarchyAlpha);
    const x = lerp(centre - 2 * span / LEVELS.length, planX, open);
    const y = lerp(hierarchyY, coreY, open);
    // Crossfade the early detail layout into the compact shared register;
    // never translate columns or fade out a title independently of its art.
    const compactCore = still ? 0 : ramp(p, .287, .386);
    const cw = lerp(span / LEVELS.length - (narrow ? 7 : 13), compact ? 83 : narrow ? 108 : 136, open);
    const earlyHeight = narrow ? 57 : 71;
    const coreHeight = compact ? 20 : 30;
    tile(x, y, cw, lerp(earlyHeight, coreHeight, compactCore), true);
    const alpha = ctx.globalAlpha;
    if (compactCore < 1) {
      ctx.globalAlpha = alpha * (1 - compactCore);
      glyph('course', x, y - (narrow ? 12 : 19), narrow ? .79 : 1, LIME);
      label('المقرّر', x, y + (narrow ? 11 : 2), narrow ? 14 : 18);
      if (!narrow) label('05 · CRS', x, y + 23, 10, true, LIME);
    }
    ctx.globalAlpha = alpha;
  }

  if (open > 0 && depth > 0) {
    const units = compact ? .77 : 1;
    const titleSize = (narrow ? w < 355 ? 12 : 13 : 17) * units;
    const bodySize = (narrow ? w < 355 ? 10.5 : 11.5 : 13.5) * units;
    const techSize = (narrow ? 8 : 10) * units;
    // Give the record and the full role diagram each a readable hold before
    // the next chapter. The drawing is still tied only to scroll position.
    const fade = still ? Number(kind === 2) : ramp(p, .646, .761);
    const operating = 1 - ramp(fade, .05, .62);
    const scoped = ramp(fade, .32, .97);
    const connect = still ? 1 : ramp(p, .302, .429);
    const capsuleW = compact ? 83 : narrow ? 108 : 136;
    const capsuleH = compact ? 20 : 30;
    const exchange = open * (still ? 1 : ramp(p, .316, .38));
    ctx.globalAlpha = exchange;
    // Nested academic entities; the receiving section remains registered.
    if (still) tile(planX, coreY, capsuleW, capsuleH, true);
    glyph('course', planX + capsuleW * .31, coreY, compact ? .52 : .79, LIME);
    label('المقرّر', planX - capsuleW * .067, coreY, titleSize);
    wire([[planX,coreY + capsuleH / 2],[planX,sectionY - capsuleH / 2]], connect);
    tile(planX, sectionY, capsuleW, capsuleH, true);
    label('الشُّعبة', planX, sectionY, titleSize);
    wire([[planX,sectionY + capsuleH / 2],[planX,branchY]], connect);

    if (operating > .01) {
      const streamWidth = planWidth * .48;
      const streamX = [planX + streamWidth / 2, planX - streamWidth / 2];
      const streamY = top + depth * (still || compact ? .51 : .50);
      const outputY = top + depth * .83;
      const joinY = top + depth * .755;
      const rightX = planX + planWidth * .235, leftX = planX - planWidth * .235;
      const start = still ? 1 : ramp(p, .369, .483);
      const scale = Math.min(narrow ? 1.20 : 2, (streamWidth - 12) / 102, depth * (still || compact ? .20 : .24) / 52);
      ctx.globalAlpha = exchange * operating;
      // Live work spreads horizontally: two streams, then one assessment
      // junction and a single leftward handoff into the learner's own record.
      STREAMS.forEach(({ text, caption, study }, i) => {
        const x = streamX[i]!;
        const draw = still ? 1 : ramp(p, .404 + .024 * i, .531 + .022 * i);
        wire([[planX,branchY],[x,branchY],[x,streamY - 24 * scale]], start);
        if (draw <= 0) return;
        ctx.save(); ctx.globalAlpha *= draw;
        paintStoryStudy(ctx, study, x, streamY, scale, 1, draw, false);
        label(text, x, streamY + scale * 22 + (compact ? 3 : 8), titleSize);
        if (!compact && depth > 265) label(caption, x, streamY + scale * 22 + 25, bodySize, false, MUTED);
        ctx.restore();
      });
      const grade = still ? 1 : ramp(p, .498, .575);
      const record = still ? 1 : ramp(p, .542, .619);
      const fadeIn = (t: number) => { ctx.globalAlpha = exchange * operating * t; };
      const terminalW = planWidth * .374;
      const terminalH = compact ? 25 : depth < 270 ? 34 : 44;
      if (grade > 0) {
        fadeIn(grade);
        // Output ports start below the captions, not at the section again.
        const portY = Math.min(joinY - 4, streamY + scale * 22 + (!compact && depth > 265 ? 39 : 21));
        const gradeEntry = outputY - terminalH / 2;
        for (const x of streamX) wire([[x,portY],[x,joinY],[rightX,joinY],[rightX,gradeEntry]], grade);
        tile(rightX, outputY, terminalW, terminalH);
        label('الامتحانات والدرجات', rightX, outputY, still && narrow ? titleSize - 1.2 : titleSize);
      }
      if (record > 0) {
        fadeIn(record);
        wire([[rightX - terminalW / 2,outputY],[leftX + terminalW / 2,outputY]], record);
        tile(leftX, outputY, terminalW, terminalH, true);
        label('السجلّ الأكاديمي', leftX, outputY, still && narrow ? titleSize - 1.2 : titleSize);
        if (!compact && depth > 265) label('نتيجة الطالب', leftX, outputY + terminalH / 2 + 12, bodySize, false, MUTED);
      }
    }

    if (scoped > .01) {
      const scopeWidth = planWidth / 3;
      const strokeStop = top + depth * .465;
      const artY = top + depth * .587;
      const scopeBottom = top + depth * .947;
      const scale = Math.min(narrow ? 1.15 : 2.08, (scopeWidth - 22) / 96, depth * (still ? .20 : .26) / 52);
      // Shared context sends three independent lines to the top of the view
      // boundaries. No edge continues from one scope into another scope.
      ROLES.forEach(({ text, rows, code, study }, i) => {
        const x = planX + (1 - i) * scopeWidth;
        const draw = still ? 1 : ramp(p, .70 + i * .028, .832 + i * .026);
        const boundary = still ? 1 : ramp(p, .667 + i * .017, .779 + i * .018);
        if (boundary <= 0) return;
        ctx.globalAlpha = exchange * scoped * boundary;
        const inset = narrow ? 4 : 12;
        const l = x - scopeWidth / 2 + inset, r = x + scopeWidth / 2 - inset;
        const corner = compact ? 5 : 8;
        wire([[planX,branchY],[x,branchY],[x,strokeStop]], boundary);
        ctx.fillStyle = PETROL; ctx.fillRect(l,strokeStop,r-l,scopeBottom-strokeStop);
        line([[x-6,strokeStop],[l+corner,strokeStop],[l,strokeStop+corner],[l,scopeBottom-corner],[l+corner,scopeBottom],[r-corner,scopeBottom],[r,scopeBottom-corner],[r,strokeStop+corner],[r-corner,strokeStop],[x+6,strokeStop]], MUTED);
        cross(x,strokeStop,LIME,4);
        if (draw <= 0) return;
        ctx.globalAlpha *= draw;
        paintStoryStudy(ctx, study, x, artY, scale, 1, draw, false);
        const textY = artY + scale * 22 + (compact ? 10 : 15);
        label(text, x, textY, titleSize);
        if (depth >= 190) {
          const scopeTextSize = Math.min(bodySize, (scopeWidth - 10) / 7.6);
          rows.forEach((row,j) => label(row,x,textY + titleSize + (narrow ? 1 : 3) + j * (scopeTextSize + 2),scopeTextSize,false,MUTED));
          if (depth > 320) label(code,x,scopeBottom - 12,techSize,true,LIME);
        }
      });
    }
  }
  ctx.restore();
}
