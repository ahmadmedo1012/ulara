import { useState } from 'react';
import { EXPERIENCE_COPY, PHASES, STATION_NAMES } from './copy';
import { STATION_SEALS } from './art/generated-art';

export function CollectionDemos({
  activePlate,
  onSelectPlate,
}: {
  activePlate: number | null;
  onSelectPlate: (idx: number | null) => void;
}) {
  const [flippedTab, setFlippedTab] = useState<'video' | 'notes'>('video');

  return (
    <div className="exp-plates-grid" role="region" aria-label={EXPERIENCE_COPY.act4.title}>
      {EXPERIENCE_COPY.act4.plates.map((plate, idx) => {
        const isOpen = activePlate === idx;
        return (
          <div key={plate.id} className={`exp-plate ${isOpen ? 'is-open' : ''}`}>
            <button
              type="button"
              className="exp-plate-trigger"
              aria-expanded={isOpen}
              onClick={() => onSelectPlate(isOpen ? null : idx)}
            >
              <span className="exp-plate-num">{String(idx + 1).padStart(2, '0')}</span>
              <span className="exp-plate-title">{plate.title}</span>
              <span className="exp-plate-desc">{plate.desc}</span>
            </button>

            {isOpen && (
              <div className="exp-plate-demo" aria-live="polite">
                <span className="exp-demo-badge">{EXPERIENCE_COPY.act3.demoLabel}</span>
                {idx === 0 && (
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
                )}

                {idx === 1 && (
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
                )}

                {idx === 2 && (
                  <div className="exp-mini-flipped">
                    <div className="exp-mini-tabs">
                      <button
                        type="button"
                        className={flippedTab === 'video' ? 'is-active' : ''}
                        onClick={() => setFlippedTab('video')}
                      >
                        المقطع المرئي
                      </button>
                      <button
                        type="button"
                        className={flippedTab === 'notes' ? 'is-active' : ''}
                        onClick={() => setFlippedTab('notes')}
                      >
                        ملاحظات الصفّ
                      </button>
                    </div>
                    <p>
                      {flippedTab === 'video'
                        ? 'محاضرة مسجّلة قصيرة (08:40) مع فهرس زمني للأسئلة قبل اللقاء.'
                        : 'ثلاثة أسئلة نقاشية محضّرة مسبقًا لوقت القاعة.'}
                    </p>
                  </div>
                )}

                {idx === 3 && (
                  <ol className="exp-mini-research">
                    <li>صياغة الفرضية والمرجعية</li>
                    <li>تحكيم المسوّدة الأولى</li>
                    <li>الاعتماد والتوثيق الأرشيفي</li>
                  </ol>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
