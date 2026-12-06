/**
 * T0Twin.tsx — the static comic twin (B-lane, r397 «Two Desks»).
 *
 * A real HTML/SVG/CSS strip that tells the same story with no JavaScript:
 * one figure per story beat, RTL reading order, meaningful alt + figcaption,
 * and the Act III path-drawing as a keyboard-operable station picker.
 * Panels keep a fixed aspect ratio, so nothing shifts when fonts or SVGs
 * arrive — zero layout shift by construction.
 *
 * `T0TwinPanel` is the single-beat plate the experience shell mounts in its
 * T0 branch; `T0TwinStrip` is the full no-JS/print reading layer.
 */
import { useState } from 'react';
import './twin.css';
import { PrintmakingBackdrop } from '../art/PrintmakingBackdrop';
import { CHARACTER_ART, type CharacterArt } from '../art/generated-characters';
import { INKED_PANEL_FRAMES, STATION_SEALS } from '../art/generated-art';

export function getCharacterArt(kind: string, state: string): CharacterArt | undefined {
  return CHARACTER_ART.find((a) => a.kind === kind && a.state === state);
}
import { PHASES, STATIONS } from '../copy';
import { STORY_BEATS, STORY_DEMO_LABEL, type StoryBeat } from '../story';

export interface TwinPanelProps {
  readonly beat: StoryBeat;
  readonly panelIndex: number;
  readonly showPicker?: boolean;
}

export function CharacterPortrait({ beat }: { beat: StoryBeat }) {
  const art = getCharacterArt(beat.character, beat.state);
  if (!art) return null;
  const hullInk = beat.index === 23 ? 'var(--accent)' : 'var(--ink)';
  return (
    <g className="exp-twin-art">
      <g transform="translate(60 20) scale(0.72)">
        <defs>
          <clipPath id={`exp-twin-silhouette-${beat.index}`}>
            <path d={art.hull} />
          </clipPath>
        </defs>
        <path d={art.hull} fill={hullInk} stroke={hullInk} strokeWidth={3} />
        <path
          d={art.hull}
          fill={`url(#exp-print-etch-${beat.index})`}
          clipPath={`url(#exp-twin-silhouette-${beat.index})`}
          opacity={0.35}
        />
        {art.props.map((p, i) => (
          <path key={i} d={p} fill="none" stroke="var(--ink)" strokeWidth={3} />
        ))}
      </g>
      <g transform="translate(640 40) scale(1.05)">
        <ellipse cx="128" cy="145" rx="76" ry="84" fill="var(--paper)" stroke="var(--ink)" strokeWidth={4} />
        <path d={art.face.brows} fill="none" stroke="var(--ink)" strokeWidth={4} />
        <path d={art.face.eyes} fill="none" stroke="var(--ink)" strokeWidth={4} />
        <path d={art.face.mouth} fill="none" stroke="var(--ink)" strokeWidth={4} />
        <path d={art.face.hatch} fill="none" stroke="var(--ink)" strokeWidth={3} />
      </g>
    </g>
  );
}

export function TwinStationPicker() {
  const [sealed, setSealed] = useState<readonly number[]>([]);
  const last = sealed[sealed.length - 1];
  const lastName = last === undefined ? '' : (STATIONS[last]?.name ?? '');
  const status =
    sealed.length === 0
      ? 'لم تُرسم محطة بعد'
      : `خُتمت ${sealed.length} من عشرون محطة، آخرها ${lastName}`;
  const seal = (i: number) => setSealed((s) => (s.includes(i) ? s : [...s, i]));
  const lift = () => setSealed((s) => s.slice(0, -1));
  const move = (current: number, d: number) => {
    const next = Math.min(STATIONS.length - 1, Math.max(0, current + d));
    document.querySelector<HTMLButtonElement>(`[data-station="${next}"]`)?.focus();
  };
  return (
    <div
      className="exp-twin-picker"
      role="group"
      aria-label="منتقي المحطات — ارسم المسار"
      onKeyDown={(e) => {
        if (e.key === 'Backspace') {
          e.preventDefault();
          lift();
        }
      }}
    >
      <div className="exp-twin-map" role="listbox" aria-label="عشرون محطة في أربع مراحل" aria-multiselectable="true">
        <svg viewBox="0 0 1000 500" className="exp-twin-map-svg" aria-hidden="true">
          <path d={INKED_PANEL_FRAMES[0]!} fill="none" stroke="currentColor" strokeWidth={2} />
          {STATIONS.map((st) => (
            <circle key={st.index} cx={st.x} cy={st.y} r={10} fill={sealed.includes(st.index) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} />
          ))}
        </svg>
        {STATIONS.map((st) => (
          <button
            key={st.index}
            type="button"
            className={`exp-twin-station${sealed.includes(st.index) ? ' is-sealed' : ''}`}
            data-station={st.index}
            aria-pressed={sealed.includes(st.index)}
            aria-label={`محطة ${st.name} — ${PHASES[st.phaseIndex]!}`}
            style={{
              insetInlineStart: `${Math.min(90, Math.max(10, 100 - st.x / 10))}%`,
              insetBlockStart: `${st.y / 5}%`,
            }}
            onClick={() => seal(st.index)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                seal(st.index);
              }
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                move(st.index, 1);
              }
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                move(st.index, -1);
              }
            }}
          >
            <span aria-hidden="true">
              <svg viewBox="0 0 64 64" width="18" height="18">
                <path d={STATION_SEALS[st.index]!.inner} fill="none" stroke="currentColor" strokeWidth={2} />
                {sealed.includes(st.index) ? (
                  <path d={STATION_SEALS[st.index]!.core} fill="currentColor" />
                ) : null}
              </svg>
            </span>
            <span className="sr-only">{st.name}</span>
          </button>
        ))}
      </div>
      <p className="exp-twin-picker-status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

export function T0TwinPanel({ beat, panelIndex, showPicker }: TwinPanelProps) {
  return (
    <figure className="exp-twin-figure" data-beat={beat.index} data-role={beat.role}>
      <svg
        className="exp-twin-plate"
        viewBox="0 0 1000 620"
        role="img"
        aria-label={beat.alt}
        preserveAspectRatio="xMidYMid meet"
      >
        <PrintmakingBackdrop
          beatIndex={beat.index}
          framePath={INKED_PANEL_FRAMES[panelIndex % INKED_PANEL_FRAMES.length]!}
        />
        {beat.index !== 7 ? <CharacterPortrait beat={beat} /> : null}
      </svg>
      <figcaption className="exp-twin-caption">
        <span className="exp-twin-title">{beat.title}</span>
        <span className="exp-twin-speech">{beat.speech}</span>
        <span className="exp-twin-caption-text">{beat.caption}</span>
        {beat.feature ? <span className="exp-twin-feature">{beat.feature}</span> : null}
        {beat.demo ? <span className="exp-twin-demo">{STORY_DEMO_LABEL}</span> : null}
      </figcaption>
      {showPicker ? <TwinStationPicker /> : null}
    </figure>
  );
}

export function T0TwinPanelForAct({ act }: { act: number }) {
  const beat = STORY_BEATS.find((b) => b.act === act) ?? STORY_BEATS[0]!;
  return <T0TwinPanel beat={beat} panelIndex={beat.index} showPicker={act === 3} />;
}

export function T0TwinStrip() {
  return (
    <div className="exp-twin-strip" role="region" aria-label="قصص الطاولتان — النسخة الساكنة">
      {STORY_BEATS.map((beat) => (
        <T0TwinPanel key={beat.index} beat={beat} panelIndex={beat.index} showPicker={beat.index === 11} />
      ))}
    </div>
  );
}
