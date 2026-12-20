import type { XY } from './campus-choreography';

const PETROL = '#052424';
const LIME = '#ABFF02';
const MUTED = '#A9C2B9';
const LINE = 'rgba(169,194,185,.55)';
const FILL = 'rgba(169,194,185,.13)';
export type StoryStudy = 'section' | 'schedule' | 'coursework' | 'personal' | 'assigned' | 'institution';

/** Original drafting studies, not interface mockups. Local grid: 96 × 52. */
export function paintStoryStudy(ctx: CanvasRenderingContext2D, kind: StoryStudy, x: number, y: number, scale: number, opacity: number, reveal: number) {
  if (opacity < .01 || scale < .27) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.globalAlpha *= opacity;
  ctx.lineWidth = 1 / scale; ctx.lineJoin = 'round';
  const path = (points: readonly XY[], ink = MUTED, close = false, fill?: string) => {
    ctx.beginPath();
    points.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    if (close) ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.strokeStyle = ink; ctx.stroke();
  };
  const rect = (x0: number, y0: number, rw: number, rh: number, fill = FILL, stroke = LINE) => {
    ctx.fillStyle = fill; ctx.fillRect(x0, y0, rw, rh);
    ctx.strokeStyle = stroke; ctx.strokeRect(x0, y0, rw, rh);
  };
  const dot = (x0: number, y0: number, r = 1.7, ink = LIME) => {
    ctx.beginPath(); ctx.arc(x0, y0, r, 0, 2 * Math.PI); ctx.fillStyle = ink; ctx.fill();
  };
  const select = (n: number) => reveal > n ? LIME : MUTED;

  // Fine plate and indexed drafting corners keep the three independent
  // pictures legible without boxing them into a dashboard surface.
  path([[-48, -17], [-39, -26], [48, -26], [48, 17], [39, 26], [-48, 26]], LINE, true, PETROL);
  path([[-46, -10], [-46, -20], [-38, -24], [-28, -24]], MUTED);
  path([[46, 10], [46, 20], [38, 24], [28, 24]], MUTED);

  switch (kind) {
    case 'section': {
      // Exploded teaching space: lectern above seated rows on a shared floor.
      const floor = (u: number, v: number, level = 0): XY => [u + v * .68, v * .52 - level];
      path([floor(-29,-14), floor(22,-14), floor(22,15), floor(-29,15)], LINE, true, FILL);
      path([floor(-29,15), floor(22,15), floor(22,20), floor(-29,20)], LINE, true);
      path([floor(-23,-12,11), floor(10,-12,11), floor(10,-12,5), floor(-23,-12,5)], select(.16), true, PETROL);
      for (let col = 0; col < 4; col++) for (let row = 0; row < 3; row++) {
        const ux = -22 + col * 10, vz = -4 + row * 7;
        const ink = row === 1 && col === 2 ? select(.62) : MUTED;
        path([floor(ux,vz,3), floor(ux+6,vz,3), floor(ux+6,vz+4,3), floor(ux,vz+4,3)], ink, true, PETROL);
      }
      break;
    }
    case 'schedule': {
      // One lecture crosses the timetable lanes; the attendance marks align.
      for (const baseline of [-12, 0, 12]) path([[-29,baseline],[31,baseline]], LINE);
      for (const axis of [-29, -9, 11, 31]) path([[axis,-16],[axis,16]], LINE);
      rect(-27,-11,16,7); rect(13,1,16,7); rect(-7,-5,16,10,'rgba(171,255,2,.16)',select(.40));
      path([[1,-16],[1,17]], select(.50));
      dot(-24,19,1.3,MUTED); dot(-16,19,1.3,MUTED); dot(-8,19,1.3,select(.65));
      break;
    }
    case 'coursework': {
      // A source, a hand-in and an assessment sit at three separate stations.
      for (let i = 0; i < 3; i++) {
        const sx = -28 + i * 21, sy = 4 - i * 7;
        const ink = i === 2 ? select(.55) : MUTED;
        path([[sx,sy-11],[sx+10,sy-11],[sx+15,sy-6],[sx+15,sy+10],[sx,sy+10]], ink, true, PETROL);
        path([[sx+10,sy-11],[sx+10,sy-6],[sx+15,sy-6]], ink);
        path([[sx+3,sy],[sx+11,sy]], LINE); path([[sx+3,sy+4],[sx+8,sy+4]], LINE);
        if (i < 2) path([[sx+16,sy-1],[sx+21,sy-1],[sx+21,sy-5]], LINE);
      }
      break;
    }
    case 'personal': {
      // One learner's line through their own work; no other student records.
      const route = [[-29,10],[-11,10],[4,0],[16,0],[29,-12]] as const;
      path(route, select(.35));
      route.forEach(([px,py], i) => dot(px, py, i === route.length - 1 ? 3 : 1.5, select(i / route.length)));
      path([[-31,-11],[-31,15],[32,15]], LINE);
      break;
    }
    case 'assigned': {
      // A roster/attendance lens that returns only the assigned section.
      for (let row = 0; row < 3; row++) {
        const py = -12 + row * 12;
        dot(-28,py,2,MUTED); path([[-20,py],[-5,py]], LINE);
        for (const dx of [9,19,29]) rect(dx-2,py-2,4,4,dx === 19 ? 'rgba(171,255,2,.22)' : FILL,dx === 19 ? select(.45 + row*.12) : LINE);
      }
      break;
    }
    case 'institution': {
      // An aggregate: filled bands, no names or individual grades.
      path([[-30,-16],[-30,15],[31,15]], LINE);
      for (const [bx, bh] of [[-20,10],[-5,19],[10,27],[25,17]] as const) {
        rect(bx-3,15-bh,7,bh,bx === 10 ? 'rgba(171,255,2,.2)' : FILL,bx === 10 ? select(.57) : LINE);
      }
      break;
    }
  }
  ctx.restore();
}
