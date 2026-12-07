import type { ReactNode } from 'react';
import { STATIONS } from '../copy';
import { beatArt } from './beats';

interface PrintmakingBackdropProps {
  readonly beatIndex: number;
  readonly framePath: string;
}

const routePoints = STATIONS.map((station) => `${station.x},${station.y}`).join(' ');

function PaperField() {
  return (
    <>
      <rect width="1000" height="620" fill="var(--paper)" />
      <path d="M56 74H944M56 548H944" stroke="var(--gold)" strokeWidth={2} opacity={0.7} />
      <path d="M70 0V620M930 0V620" stroke="var(--ink)" strokeWidth={2} opacity={0.1} />
      <path d="M42 42h24m-12-12v24m880-12h24m-12-12v24M42 578h24m-12-12v24m880-12h24m-12-12v24" fill="none" stroke="var(--gold)" strokeWidth={3} />
    </>
  );
}

function DeskScene({ beatIndex }: { beatIndex: number }) {
  if (beatIndex === 0) {
    return (
      <g>
        <path d="M100 146H900M100 222H900M100 298H900M100 374H900M100 450H900" stroke="var(--gold)" strokeWidth={2} opacity={0.48} />
        <circle cx="500" cy="298" r="95" fill="var(--accent)" />
        <circle cx="500" cy="298" r="28" fill="var(--ink)" />
        <path d="M690 106 602 296" stroke="var(--ink)" strokeWidth={18} strokeLinecap="round" />
        <path d="m602 296-13 34 31-20" fill="var(--gold)" stroke="var(--ink)" strokeWidth={5} />
        <path d="M690 106l22-44" stroke="var(--ink)" strokeWidth={7} />
      </g>
    );
  }
  if (beatIndex === 1) {
    return (
      <g>
        <path d="M96 414H904V548H96Z" fill="var(--ink)" />
        <path d="M150 390H484V190Q317 72 150 190Z" fill="var(--paper)" stroke="var(--accent)" strokeWidth={12} />
        <path d="M500 390H850V202Q675 70 500 202Z" fill="var(--paper)" stroke="var(--gold)" strokeWidth={12} />
        <path d="M260 388V220a58 58 0 0 1 116 0v168" fill="none" stroke="var(--ink)" strokeWidth={7} />
        <path d="M600 388V230a58 58 0 0 1 116 0v158" fill="var(--accent)" />
        <path d="M676 302h1" stroke="var(--paper)" strokeWidth={9} strokeLinecap="round" />
      </g>
    );
  }
  if (beatIndex === 2) {
    return (
      <g>
        <path d="M88 118 380 92 408 422 110 448Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={8} />
        <path d="M374 164 650 104 722 428 442 486Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={8} />
        <path d="M630 168 878 212 820 502 580 454Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={8} />
        <path d="M136 176h192m-177 46h144m-127 46h156M462 224l172-36m-163 83 180-38m-165 82 164-34m-35-42c90-48 141 26 205 18s80-86 145-66" fill="none" stroke="var(--gold)" strokeWidth={9} strokeLinecap="round" />
        <path d="M468 394C560 326 508 290 618 276S724 236 825 236" fill="none" stroke="var(--accent)" strokeWidth={12} strokeDasharray="2 24" strokeLinecap="round" />
      </g>
    );
  }
  if (beatIndex === 3) {
    return (
      <g>
        <path d="M112 98H874V500H112Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={12} />
        <path d="M142 166H844M142 242H844M142 318H844M142 394H844M286 132V468M430 132V468M574 132V468M718 132V468" stroke="var(--gold)" strokeWidth={3} />
        <path d="M162 176h82m66 76h82m66-76h82m66 152h82m66-76h82" stroke="var(--accent)" strokeWidth={16} strokeLinecap="round" />
        <path d="M840 480H884V536H840Z" fill="var(--accent)" />
      </g>
    );
  }
  if (beatIndex === 4) {
    return (
      <g>
        <rect x="162" y="106" width="676" height="398" fill="var(--paper)" stroke="var(--ink)" strokeWidth={10} />
        <path d="M162 204H838M274 106V504M386 204V504M498 204V504M610 204V504M722 204V504M162 304H838M162 404H838" stroke="var(--gold)" strokeWidth={4} />
        <path d="M500 230a28 28 0 1 0 0.1 0M500 230v50l42 24" fill="none" stroke="var(--accent)" strokeWidth={14} strokeLinecap="round" />
        <path d="M188 144H268M300 144H380M412 144H492M524 144H604M636 144H716M748 144H812" stroke="var(--ink)" strokeWidth={12} strokeLinecap="round" />
      </g>
    );
  }
  if (beatIndex === 5) {
    return (
      <g>
        <rect x="128" y="110" width="744" height="402" fill="var(--paper)" stroke="var(--ink)" strokeWidth={10} />
        <path d="M222 110V512M316 110V512M410 110V512M504 110V512M598 110V512M692 110V512M786 110V512M128 210H872M128 310H872M128 410H872" stroke="var(--gold)" strokeWidth={3} />
        {Array.from({ length: 24 }, (_, i) => {
          const x = 175 + (i % 8) * 94;
          const y = 160 + Math.floor(i / 8) * 100;
          return <circle key={i} cx={x} cy={y} r={i === 10 ? 25 : 12} fill={i === 10 ? 'var(--accent)' : 'var(--ink)'} opacity={i === 10 ? 1 : 0.7} />;
        })}
        <path d="M780 416v64m-16-16 16 16 16-16" fill="none" stroke="var(--accent)" strokeWidth={10} />
      </g>
    );
  }
  if (beatIndex === 6) {
    return (
      <g>
        <path d="M112 92H888V480H112Z" fill="var(--ink)" />
        <path d="M164 138H836V428H164Z" fill="var(--paper)" />
        <path d="M164 360 334 246 444 324 580 198 836 378V428H164Z" fill="var(--accent)" opacity={0.9} />
        <circle cx="720" cy="202" r="42" fill="var(--gold)" />
        <path d="M198 178h132m-132 32h84" stroke="var(--ink)" strokeWidth={8} />
        <path d="M176 482H824" stroke="var(--gold)" strokeWidth={8} />
      </g>
    );
  }
  return (
    <g>
      <rect width="1000" height="620" fill="var(--accent)" />
      <path d="M60 0V620M940 0V620" stroke="var(--gold)" strokeWidth={3} opacity={0.9} />
      <path d="M90 74H910M90 546H910" stroke="var(--accent-fg)" strokeWidth={2} opacity={0.55} />
      <g className="exp-twin-mantra" direction="rtl" textAnchor="middle" fill="var(--accent-fg)">
        <text x="500" y="190">أقرأ بعمق</text>
        <text x="500" y="370">أمارس بدقّة</text>
        <text x="500" y="550">أتقن بثبات</text>
      </g>
    </g>
  );
}

function ThreadTriptych({ beatIndex }: { beatIndex: number }) {
  const accent = beatIndex === 8 ? 'var(--accent)' : beatIndex === 9 ? 'var(--ink)' : 'var(--gold)';
  return (
    <g>
      <path d="M0 0H334V620H0ZM334 0H667V620H334ZM667 0H1000V620H667Z" fill="var(--paper)" />
      <path d="M334 0V620M667 0V620" stroke="var(--gold)" strokeWidth={3} />
      <path d="M72 136H274V482H72ZM398 136H600V482H398ZM724 136H926V482H724Z" fill="none" stroke="var(--ink)" strokeWidth={7} />
      <path d="M174 168V450M500 168V450M826 168V450" stroke={accent} strokeWidth={18} strokeLinecap="round" />
      <path d="M174 458C280 525 391 384 500 450S716 514 826 458" fill="none" stroke={accent} strokeWidth={12} />
      <circle cx={beatIndex === 8 ? 174 : beatIndex === 9 ? 500 : 826} cy="450" r="26" fill="var(--paper)" stroke={accent} strokeWidth={12} />
      <path d="M150 108h48m-24-24v48M476 108h48m-24-24v48M802 108h48m-24-24v48" stroke="var(--gold)" strokeWidth={5} />
    </g>
  );
}

function MapPlate({ beatIndex }: { beatIndex: number }) {
  const stationCount = (beatIndex - 10) * 5;
  const revealedPoints = STATIONS.slice(0, stationCount).map((station) => `${station.x},${station.y}`).join(' ');
  const activePhase = beatIndex - 11;
  return (
    <g>
      <path d="M92 112H908V508H92Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={8} />
      {[0, 1, 2, 3].map((phase) => (
        <rect key={phase} x={112 + phase * 198} y="132" width="190" height="40" fill={phase === activePhase ? 'var(--accent)' : 'var(--gold)'} opacity={phase <= activePhase ? 1 : 0.32} />
      ))}
      <polyline points={routePoints} fill="none" stroke="var(--gold)" strokeWidth={8} strokeDasharray="4 20" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 60)" />
      {revealedPoints ? <polyline points={revealedPoints} fill="none" stroke="var(--accent)" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 60)" /> : null}
      {STATIONS.map((station, index) => {
        const complete = index < stationCount;
        const phase = Math.floor(index / 5);
        return (
          <circle
            key={station.index}
            cx={station.x}
            cy={station.y + 60}
            r={complete ? 15 : 9}
            fill={complete ? (phase === 3 ? 'var(--gold)' : 'var(--accent)') : 'var(--paper)'}
            stroke={complete ? 'var(--ink)' : 'var(--gold)'}
            strokeWidth={4}
          />
        );
      })}
      <path d="M120 466H880" stroke="var(--ink)" strokeWidth={2} opacity={0.25} />
    </g>
  );
}

function ThreadOnDesk() {
  /* beat 15 — the thread reaches the professor's desk and blooms into the
     live matrix. Beat 16 is the matrix plate itself; they must never share. */
  return (
    <g>
      <path d="M120 470H880V512H120Z" fill="var(--ink)" />
      <path d="M156 512h22v106h-22Zm706 0h22v106h-22Z" fill="var(--ink)" />
      <path d="M300 226H780V450H300Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={8} />
      <path d="M420 226V450M540 226V450M660 226V450M300 300H780M300 374H780" stroke="var(--gold)" strokeWidth={3} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <circle key={i} cx={360 + (i % 4) * 120} cy={262 + Math.floor(i / 4) * 74} r={i % 3 === 0 ? 15 : 9} fill={i % 3 === 0 ? 'var(--accent)' : 'var(--ink)'} />
      ))}
      <path d="M60 120C208 216 236 356 318 452" fill="none" stroke="var(--accent)" strokeWidth={12} strokeLinecap="round" />
      <circle cx="318" cy="452" r="20" fill="var(--accent)" />
      <path d="M486 512H714V556H486Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={5} />
    </g>
  );
}

function FeaturePlate({ beatIndex }: { beatIndex: number }) {
  if (beatIndex === 16) {
    return (
      <g>
        <path d="M106 100H894V518H106Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={10} />
        <path d="M248 100V518M378 100V518M508 100V518M638 100V518M768 100V518M106 200H894M106 300H894M106 400H894" stroke="var(--gold)" strokeWidth={3} />
        {Array.from({ length: 28 }, (_, i) => (
          <circle key={i} cx={168 + (i % 6) * 130} cy={150 + Math.floor(i / 6) * 100} r={(i * 7) % 4 === 0 ? 17 : 10} fill={(i + beatIndex) % 5 === 0 ? 'var(--accent)' : 'var(--ink)'} opacity={0.85} />
        ))}
        <path d="M220 472c118-54 196-24 304-74s192-15 276-74" fill="none" stroke="var(--accent)" strokeWidth={8} strokeDasharray="12 13" />
      </g>
    );
  }
  if (beatIndex === 17) {
    return (
      <g>
        <path d="M140 112H860V504H140Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={10} />
        <polyline points={routePoints} fill="none" stroke="var(--accent)" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" transform="translate(0 60)" />
        {STATIONS.map((station, i) => (
          <circle key={station.index} cx={station.x} cy={station.y + 60} r={i % 5 === 4 ? 18 : 10} fill={i % 5 === 4 ? 'var(--gold)' : 'var(--paper)'} stroke="var(--ink)" strokeWidth={4} />
        ))}
        <path d="M180 452H820" stroke="var(--gold)" strokeWidth={2} />
      </g>
    );
  }
  if (beatIndex === 18) {
    return (
      <g>
        <path d="M126 88H874V394H126Z" fill="var(--ink)" stroke="var(--ink)" strokeWidth={8} />
        <path d="M160 124H840V356H160Z" fill="var(--paper)" />
        <path d="M160 310 344 182 474 276 624 162 840 304V356H160Z" fill="var(--accent)" />
        <circle cx="500" cy="238" r="36" fill="var(--paper)" />
        <path d="M472 216 530 238 472 260Z" fill="var(--ink)" />
        <path d="M176 450H824M176 482H730" stroke="var(--gold)" strokeWidth={10} strokeLinecap="round" />
      </g>
    );
  }
  if (beatIndex === 19) {
    return (
      <g>
        <path d="M176 86H710V520H176Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={9} />
        <path d="M226 156H660M226 202H626M226 248H660M226 294H592M226 374H660M226 420H628" stroke="var(--gold)" strokeWidth={8} strokeLinecap="round" />
        <path d="m226 340 22 22 42-50" fill="none" stroke="var(--accent)" strokeWidth={10} />
        <path d="m690 194 176-48v110l-176 48Zm-8 180 170-46v92l-170 46Z" fill="var(--accent)" stroke="var(--ink)" strokeWidth={6} />
        <path d="m728 208 102-28m-96 52 102-28m-112 196 98-26m-92 49 98-26" stroke="var(--paper)" strokeWidth={5} />
      </g>
    );
  }
  if (beatIndex === 20) {
    return (
      <g>
        <path d="M126 110H874V504H126Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={10} />
        <path d="M126 188H874M126 266H874M126 344H874M126 422H874M288 110V504M450 110V504M612 110V504M774 110V504" stroke="var(--gold)" strokeWidth={3} />
        {[0, 1, 2, 3, 4].map((row) => (
          <path key={row} d={`m${154 + (row % 3) * 162} ${148 + row * 78} 15 15 28-35`} fill="none" stroke={row === 3 ? 'var(--accent)' : 'var(--ink)'} strokeWidth={8} />
        ))}
        <path d="M836 472h36v40h-36Z" fill="var(--accent)" />
      </g>
    );
  }
  return (
    <g>
      <path d="M120 112H880V508H120Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={10} />
      <path d="M270 220a78 78 0 1 0 0.1 0M500 220a78 78 0 1 0 0.1 0M730 220a78 78 0 1 0 0.1 0" fill="none" stroke="var(--gold)" strokeWidth={8} />
      <path d="M210 420c0-54 28-84 60-84s60 30 60 84m110 0c0-54 28-84 60-84s60 30 60 84m110 0c0-54 28-84 60-84s60 30 60 84" fill="var(--accent)" stroke="var(--ink)" strokeWidth={7} />
      <path d="M170 476H830" stroke="var(--ink)" strokeWidth={8} />
      <circle cx="500" cy="156" r="24" fill="var(--accent)" />
    </g>
  );
}

function StandardsBoard() {
  return (
    <g>
      <path d="M112 92H888V516H112Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth={14} />
      <path d="M156 136H844V472H156Z" fill="var(--paper)" stroke="var(--gold)" strokeWidth={5} />
      <path d="M286 136V472M424 136V472M562 136V472M700 136V472M156 220H844M156 304H844M156 388H844" stroke="var(--gold)" strokeWidth={3} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`m${194 + (i % 3) * 138} ${178 + Math.floor(i / 3) * 168} 20 20 42-48`} fill="none" stroke="var(--accent)" strokeWidth={9} />
      ))}
      <path d="M184 548H816" stroke="var(--ink)" strokeWidth={14} />
    </g>
  );
}

function OpenDoor() {
  return (
    <g>
      <rect width="1000" height="620" fill="var(--ink)" />
      <path d="M232 574V250a268 268 0 0 1 536 0v324Z" fill="var(--paper)" />
      <path d="M306 574V258a194 194 0 0 1 388 0v316Z" fill="var(--accent)" />
      <path d="M402 574V276a98 98 0 0 1 196 0v298Z" fill="var(--paper)" />
      <path d="M500 574V282a90 90 0 0 1 90 90v202Z" fill="var(--gold)" />
      <path d="M92 574H232M768 574H908" stroke="var(--gold)" strokeWidth={26} />
      <path d="M132 516H254M744 516H868M166 468H276M724 468H834" stroke="var(--paper)" strokeWidth={12} />
      <path d="M230 460C324 382 356 308 430 280S568 320 654 208" fill="none" stroke="var(--gold)" strokeWidth={12} />
      <circle cx="654" cy="208" r="18" fill="var(--paper)" />
    </g>
  );
}

export function PrintmakingBackdrop({ beatIndex, framePath }: PrintmakingBackdropProps) {
  const hatchId = `exp-print-hatch-${beatIndex}`;
  const dotsId = `exp-print-dots-${beatIndex}`;
  const etchId = `exp-print-etch-${beatIndex}`;
  let scene: ReactNode;

  /* one row per beat in art/beats.ts — a range here is how wave 1 shipped
     six identical plates for beats 16–21 */
  const { mode } = beatArt(beatIndex);
  if (mode === 'thread-on-desk') scene = <ThreadOnDesk />;
  else if (beatIndex <= 7) scene = <DeskScene beatIndex={beatIndex} />;
  else if (beatIndex <= 10) scene = <ThreadTriptych beatIndex={beatIndex} />;
  else if (beatIndex <= 14) scene = <MapPlate beatIndex={beatIndex} />;
  else if (beatIndex <= 21) scene = <FeaturePlate beatIndex={beatIndex} />;
  else if (mode === 'standards-board') scene = <StandardsBoard />;
  else scene = <OpenDoor />;

  return (
    <g aria-hidden="true">
      <defs>
        <pattern id={hatchId} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V12" stroke="var(--paper)" strokeWidth={2} />
        </pattern>
        <pattern id={etchId} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V16" stroke="var(--paper)" strokeWidth={3} />
        </pattern>
        <pattern id={dotsId} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="2.5" fill="var(--ink)" />
        </pattern>
      </defs>
      <PaperField />
      {scene}
      {beatIndex >= 8 && beatIndex <= 10 ? (
        <path d="M174 450C280 525 391 384 500 450S716 514 826 458" fill="none" stroke="var(--accent)" strokeWidth={3} strokeDasharray="4 12" opacity={0.7} />
      ) : null}
      {beatIndex === 7 ? <path d="M0 0H1000V620H0Z" fill={`url(#${hatchId})`} opacity={0.12} /> : null}
      {beatIndex === 23 ? <path d="M0 0H1000V620H0Z" fill={`url(#${hatchId})`} opacity={0.1} /> : null}
      <path d="M0 0H1000V620H0Z" fill={`url(#${dotsId})`} opacity={beatIndex >= 11 && beatIndex <= 14 ? 0.035 : 0.045} />
      <path d={framePath} fill="none" stroke="var(--gold)" strokeWidth={10} transform="translate(6 4)" />
      <path d={framePath} fill="none" stroke="var(--ink)" strokeWidth={4} />
    </g>
  );
}
