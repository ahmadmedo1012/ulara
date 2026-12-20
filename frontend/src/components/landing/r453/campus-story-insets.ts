import { lerp, ramp, type XY } from './campus-choreography';

const PETROL = '#052424';
const LIME = '#ABFF02';
const MUTED = '#A9C2B9';
const LINE = 'rgba(169,194,185,.55)';
const FILL = 'rgba(169,194,185,.13)';
export type StoryStudy = 'section' | 'schedule' | 'coursework' | 'personal' | 'assigned' | 'institution';

/** Original drafting studies, not interface mockups. Local grid: 96 × 52. */
export function paintStoryStudy(ctx: CanvasRenderingContext2D, kind: StoryStudy, x: number, y: number, scale: number, opacity: number, reveal: number, framed = true) {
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
  const build = (start: number, end: number, draw: (stage: number) => void) => {
    const stage = ramp(reveal, start, end);
    if (stage <= 0) return;
    ctx.save(); ctx.globalAlpha *= stage; draw(stage); ctx.restore();
  };
  const stroke = (points: readonly XY[], amount: number, color: string) => {
    if (amount >= 1) { path(points,color); return; }
    const length = points.slice(1).map(([px,py],i) => Math.hypot(px-points[i]![0],py-points[i]![1]));
    let available = amount * length.reduce((sum,value) => sum + value,0);
    const partial = [points[0]!];
    for (let i=0; i<length.length && available>0; i++) {
      const a=points[i]!, b=points[i+1]!, l=length[i]!;
      const portion=Math.min(1,available / (l || 1));
      partial.push([lerp(a[0],b[0],portion),lerp(a[1],b[1],portion)]);
      available-=l;
    }
    path(partial,color);
  };

  // Fine plate and indexed drafting corners keep the three independent
  // pictures legible without boxing them into a dashboard surface.
  if (framed) {
    path([[-48, -17], [-39, -26], [48, -26], [48, 17], [39, 26], [-48, 26]], LINE, true, PETROL);
    path([[-46, -10], [-46, -20], [-38, -24], [-28, -24]], MUTED);
    path([[46, 10], [46, 20], [38, 24], [28, 24]], MUTED);
  }

  switch (kind) {
    case 'section': {
      // Project the floor and risers before the lectern and the occupied rows.
      const floor = (u: number, v: number, level = 0): XY => [u + v * .68, v * .52 - level];
      build(0,.48,t => {
        path([floor(-31,-15), floor(26,-15), floor(26,16), floor(-31,16)], LINE, true, FILL);
        stroke([floor(-31,16), floor(26,16), floor(26,21), floor(-31,21),floor(-31,16)],t,MUTED);
        stroke([floor(-31,16),floor(-31,-15),floor(26,-15)],t,MUTED);
      });
      build(.15,.63,t => {
        const height = 6 + 7 * t;
        path([floor(-23,-12,height), floor(11,-12,height), floor(11,-12,6), floor(-23,-12,6)], LIME, true, PETROL);
        dot(...floor(-6,-7,4),1.9);
      });
      for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
        build(.26 + row * .075,.65 + row * .095,() => {
          const ux = -23 + col * 11, vz = -3 + row * 7;
          path([floor(ux,vz,3), floor(ux+7,vz,3), floor(ux+7,vz+4,3), floor(ux,vz+4,3)], MUTED, true, PETROL);
          dot(...floor(ux+3.5,vz+2,5),1.05,row === 1 && col === 2 ? LIME : MUTED);
        });
      }
      break;
    }
    case 'schedule': {
      // One lecture crosses the timetable lanes; the attendance marks align.
      const timetable = (x: number, y: number): XY => [x + y * .42, y * .79];
      build(0,.48,t => {
        path([timetable(-34,-19),timetable(37,-19),timetable(37,15),timetable(-34,15)], MUTED, true, FILL);
        for (const base of [-9,2,13]) stroke([timetable(-31,base),timetable(34,base)],t,LINE);
        for (const axis of [-13,7,27]) stroke([timetable(axis,-17),timetable(axis,14)],t,LINE);
      });
      build(.24,.75,t => {
        path([timetable(-12,-8),timetable(5,-8),timetable(5,1),timetable(-12,1)], LIME, true,'rgba(171,255,2,.18)');
        const [tx,ty]=timetable(-3,1);
        stroke([[tx,ty],[tx,15],[-27,15]],t,LIME);
      });
      for (let i=0;i<5;i++) build(.40+i*.066,.59+i*.076,() => {
        dot(-26 + i*12,20,1.7,i === 2 ? LIME : MUTED);
      });
      break;
    }
    case 'coursework': {
      // A source, a hand-in and an assessment sit at three separate stations.
      for (let i = 0; i < 3; i++) {
        build(i * .17, .48 + i * .18, t => {
          const sx = 19 - i * 23, sy = -5 + i * 4 + 5 * (1 - t);
          const ink = i === 2 ? LIME : MUTED;
          path([[sx,sy-12],[sx+11,sy-12],[sx+17,sy-6],[sx+17,sy+13],[sx,sy+13]], ink, true, PETROL);
          path([[sx+11,sy-12],[sx+11,sy-6],[sx+17,sy-6]], ink);
          stroke([[sx+3,sy],[sx+13,sy]],t,LINE); stroke([[sx+3,sy+5],[sx+11,sy+5]],t,LINE);
          if (i < 2) stroke([[sx-2,sy+6],[sx-5,sy+6],[sx-5,sy+12]],t,MUTED);
        });
      }
      break;
    }
    case 'personal': {
      // One learner's line through their own work; no other student records.
      const route = [[-29,10],[-11,10],[4,0],[16,0],[29,-12]] as const;
      path([[-31,-11],[-31,15],[32,15]], LINE);
      stroke(route,reveal,LIME);
      route.forEach(([px,py], i) => build(i * .17, i * .17 + .30, () => dot(px,py,i === route.length - 1 ? 3.4 : 1.9)));
      build(.62,1,t => stroke([[24,-12],[29,-17],[34,-12],[29,-7],[24,-12]],t,MUTED));
      break;
    }
    case 'assigned': {
      // A roster/attendance lens that returns only the assigned section.
      for (let row = 0; row < 3; row++) {
        const py = -12 + row * 12;
        build(row * .16,.53+row*.16,t => {
          dot(-28,py,2,MUTED); stroke([[-20,py],[-5,py]],t,LINE);
          for (const dx of [9,19,29]) rect(dx-2,py-2,4,4,dx === 19 ? 'rgba(171,255,2,.22)' : FILL,dx === 19 ? select(.45 + row*.12) : LINE);
        });
      }
      break;
    }
    case 'institution': {
      // An aggregate: filled bands, no names or individual grades.
      path([[-30,-16],[-30,15],[31,15]], LINE);
      for (const [index,[bx,bh]] of ([[25,17],[10,27],[-5,19],[-20,10]] as const).entries()) {
        build(index * .105,.61+index*.105,t => rect(bx-4,15-bh*t,8,bh*t,bx === 10 ? 'rgba(171,255,2,.2)' : FILL,bx === 10 ? LIME : MUTED));
      }
      break;
    }
  }
  ctx.restore();
}
