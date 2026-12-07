import { useState } from 'react';
import { EXPERIENCE_COPY, PHASES, STATION_NAMES } from './copy';
import { STATION_SEALS } from './art/generated-art';
import { beatArt } from './art/beats';
import { CHAPTERS } from './chapters';

/**
 * Act IV — المجموعة, printed as a spread rather than listed as four buttons.
 *
 * The structure comes from the beat's own row (`beatArt(chapter)`): its ghost
 * word is the cropped monumental mark, its tone is the paper, its index picks
 * the structural variant and the lead figure. The four collection plates are
 * the *contents list* of the spread; the lead panel prints one of them large.
 * No chapter can show another chapter's mark, folio or paper.
 */

/** the plate a beat opens on — the mode names the collection plate it prints */
const LEAD_BY_MODE: Record<string, number> = {
  'mastery-matrix': 0,
  'mastery-path': 1,
  'flipped-lecture': 2,
  'research-cycle': 3,
  'grading-ledger': 0,
  'community-table': 1,
};

export interface CollectionDemosProps {
  chapter: number;
  activePlate: number | null;
  onSelectPlate: (idx: number | null) => void;
}

export function CollectionDemos({ chapter, activePlate, onSelectPlate }: CollectionDemosProps) {
  const [flippedTab, setFlippedTab] = useState<'video' | 'notes'>('video');
  const beat = beatArt(chapter);
  const meta = CHAPTERS[chapter]!;
  /* the spread's structure is the beat's own row, never a chapter range */
  const variant = beat.layout;
  const plates = EXPERIENCE_COPY.act4.plates;
  const lead = activePlate ?? LEAD_BY_MODE[beat.mode] ?? 0;

  return (
    <div
      className="exp-spread"
      data-variant={variant}
      data-tone={beat.tone}
      data-spread={beat.mode}
      role="region"
      aria-label={EXPERIENCE_COPY.act4.title}
    >
      {/* the lead figure: the plate this beat actually prints */}
      <div className="exp-spread-lead">
        <span className="exp-spread-mark" aria-hidden="true">
          {beat.ghost}
        </span>
        <div className="exp-plate-demo" aria-live="polite">
          <span className="exp-demo-badge">
            {EXPERIENCE_COPY.act3.demoLabel} · {plates[lead]!.title}
          </span>
          <PlateFigure idx={lead} flippedTab={flippedTab} onTab={setFlippedTab} />
        </div>
        <span className="exp-spread-figure-num">{String(lead + 1).padStart(2, '0')}</span>
      </div>

      {/* the contents line: all four plates, the lead marked */}
      <ol className="exp-spread-index">
        {plates.map((plate, idx) => {
          const isLead = idx === lead;
          return (
            <li key={plate.id} className={`exp-plate${isLead ? ' is-lead' : ''}`}>
              <button
                type="button"
                className="exp-plate-trigger"
                aria-expanded={isLead}
                onClick={() => onSelectPlate(idx)}
              >
                <span className="exp-plate-num">{String(idx + 1).padStart(2, '0')}</span>
                <span className="exp-plate-title">{plate.title}</span>
                <span className="exp-plate-desc">{plate.desc}</span>
                {isLead && <span className="exp-plate-flag">مطبوعة</span>}
              </button>
            </li>
          );
        })}
      </ol>

      {/* the colophon: this chapter's own folio, title and caption */}
      <footer className="exp-spread-head">
        <span className="exp-spread-folio">
          {String(chapter + 1).padStart(2, '0')} / {CHAPTERS.length}
        </span>
        <strong className="exp-spread-title">{meta.title}</strong>
        <p className="exp-spread-caption">{meta.caption}</p>
      </footer>
    </div>
  );
}

function PlateFigure({
  idx,
  flippedTab,
  onTab,
}: {
  idx: number;
  flippedTab: 'video' | 'notes';
  onTab: (tab: 'video' | 'notes') => void;
}) {
  if (idx === 0) {
    return (
      <div className="exp-mini-matrix">
        {[
          { course: 'التحليل الرياضي', pct: 84 },
          { course: 'هندسة البرمجيات', pct: 92 },
          { course: 'نظم التشغيل', pct: 76 },
        ].map((row) => (
          <div key={row.course} className="exp-mini-row">
            <span>{row.course}</span>
            <div className="exp-mini-bar">
              <div className="exp-mini-fill" style={{ inlineSize: `${row.pct}%` }} />
            </div>
            <span className="exp-mono">{row.pct}%</span>
          </div>
        ))}
      </div>
    );
  }

  if (idx === 1) {
    return (
      <div className="exp-mini-path">
        {PHASES.map((phase, pIdx) => (
          <div key={phase} className="exp-mini-phase">
            <svg viewBox="0 0 64 64" width="28" height="28" aria-hidden="true">
              <path d={STATION_SEALS[pIdx * 5]!.outer} fill="none" stroke="currentColor" strokeWidth="2.5" />
              <path d={STATION_SEALS[pIdx * 5]!.inner} fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div>
              <strong>{phase}</strong>
              <small>{STATION_NAMES.slice(pIdx * 5, pIdx * 5 + 3).join(' · ')}</small>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (idx === 2) {
    return (
      <div className="exp-mini-flipped">
        <div className="exp-mini-tabs">
          <button type="button" className={flippedTab === 'video' ? 'is-active' : ''} onClick={() => onTab('video')}>
            المقطع المرئي
          </button>
          <button type="button" className={flippedTab === 'notes' ? 'is-active' : ''} onClick={() => onTab('notes')}>
            ملاحظات الصفّ
          </button>
        </div>
        <p>
          {flippedTab === 'video'
            ? 'محاضرة مسجّلة قصيرة (08:40) مع فهرس زمني للأسئلة قبل اللقاء.'
            : 'ثلاثة أسئلة نقاشية محضّرة مسبقًا لوقت القاعة.'}
        </p>
      </div>
    );
  }

  return (
    <ol className="exp-mini-research">
      <li>صياغة الفرضية والمرجعية</li>
      <li>تحكيم المسوّدة الأولى</li>
      <li>الاعتماد والتوثيق الأرشيفي</li>
    </ol>
  );
}
