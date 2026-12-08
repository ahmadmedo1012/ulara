/**
 * SplitBand — grammar §2 (8): copy holds its column (sticky) while the
 * figures pass on the other side, and the rows alternate left/right in
 * logical order, so RTL mirrors them for free.
 *
 * Content lanes (plan §3 #5, #9): الحياة الجامعية والكليات، ثم التبادل
 * والزيارات الدولية — كل النص أُلارا، لا هوية متقاعدة.
 *
 * The arithmetic of this band (sticky offsets, the 460-unit standing
 * figures, the flip order) lives in `styles/andrew/split.css`; this file
 * owns only the Arabic content and the reveal wiring.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { initAndrewReveal } from './reveal';
import RivetedLabel from './Riveted';
import WordBlurText from './WordBlur';
import '../../../styles/andrew/split.css';

type Figure = {
  num: string;
  label: string;
  caption: string;
  kind: 'paper' | 'night' | 'olive' | 'photo';
  img?: string;
};
type Row = {
  flip: boolean;
  /** full-bleed photographic backdrop behind the whole row (plan §4.1) */
  photo?: string;
  /** the glass register the row's figures take over their photo */
  glass?: 'day' | 'night';
  eyebrow: string;
  title: string;
  body: string;
  cta: { label: string; to: string };
  figures: Figure[];
};

const ROWS: Row[] = [
  {
    flip: false,
    photo: '/experience/media/campus-quad-fairway.webp',
    glass: 'day',
    eyebrow: 'الحياة الجامعية',
    title: 'اكسب الإتقان أينما تعلّمت',
    body: 'الحضور، التسليم، والمشاركة في الأنشطة تتحوّل تلقائيًا إلى نقاط إتقان — والنقاط تُصرف في مزايا الحرم نفسه، دون خطوة إضافية واحدة منك.',
    cta: { label: 'تصفّح الكليات', to: '/colleges' },
    figures: [
      {
        num: '01',
        label: 'وثّق محطاتك',
        caption: 'عشرون محطة إتقان — من القراءة والتلخيص حتى البرهان والتخرّج.',
        kind: 'paper',
      },
      {
        num: '02',
        label: 'أدِ اختباراتك',
        caption: 'تغذية راجعة فورية وشفافية كاملة في الدرجات.',
        kind: 'night',
      },
      {
        num: '03',
        label: 'اقضِ وقتك بالعلم',
        caption: 'لا مجموعات عشوائية ولا ملفات ضائعة — أرض واحدة تتحدّث مع خطوتك.',
        kind: 'olive',
      },
    ],
  },
  {
    flip: true,
    /* V6: the reference seats its travel row on a warm window-seat cabin
       scene (not the navy library) — the generated plate keeps the dark
       thirds the night-glass panels need */
    photo: '/experience/media/travel-window-seat.webp',
    glass: 'night',
    eyebrow: 'التبادل والزيارات الدولية',
    title: 'دراستك لا تتوقف عند حدود الحرم',
    body: 'فرص التبادل والزيارات الأكاديمية تُفتح لصاحب المسار الأنشط، وما يُقضى منها يعود فصلًا معتمدًا يُسجّل في ملفّك مباشرة.',
    cta: { label: 'المسابقات والفرص', to: '/competitions' },
    figures: [
      {
        num: '01',
        label: 'التبادل الدولي',
        caption: 'فصل كامل في جامعة شريكة، بنقاط تُحتسب عندك كما لو كنت في قاعتك.',
        kind: 'paper',
      },
      {
        num: '02',
        label: 'المؤتمرات',
        caption: 'حضور موثّق، وورقة بحثية تحمل اسم جامعتك قبل التخرّج.',
        kind: 'olive',
      },
      {
        num: '03',
        label: 'منح السفر',
        caption: 'نقاط إتقانك تتحوّل إلى تذاكر وإقامة دراسية موسّعة.',
        kind: 'night',
      },
    ],
  },
];

const KIND_CLASS: Record<Figure['kind'], string> = {
  paper: 'andrew-splitband-card--paper',
  night: 'andrew-splitband-card--night',
  olive: 'andrew-splitband-card--olive',
  photo: 'andrew-splitband-card--photo',
};

export default function SplitBand() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => initAndrewReveal(rootRef.current), []);

  return (
    <section ref={rootRef} id="life" className="andrew-splitband" aria-label="الحياة الجامعية والتبادل الدولي">
      <div className="andrew-shell">
        {ROWS.map((row) => (
          <div
            className="andrew-splitband-row"
            data-flip={row.flip ? 'true' : 'false'}
            data-glass={row.glass ?? 'none'}
            data-andrew-dark={row.glass === 'night' ? 'true' : 'false'}
            style={{ ['--row-photo' as string]: row.photo ? `url(${row.photo})` : undefined }}
            key={row.eyebrow}
          >
            <div className="andrew-splitband-copy">
              <p className="andrew-eyebrow andrew-reveal">{row.eyebrow}</p>
              <WordBlurText as="h2" className="andrew-h2" text={row.title} from={120} />
              <p className="andrew-body andrew-reveal" data-delay="2">
                {row.body}
              </p>
              <Link to={row.cta.to} className="andrew-pill andrew-pill--ghost andrew-reveal" data-delay="3">
                <RivetedLabel label={row.cta.label} />
              </Link>
            </div>
            <div className="andrew-splitband-rail">
              {row.figures.map((figure) => (
                <figure
                  key={figure.num}
                  className={`andrew-splitband-card ${KIND_CLASS[figure.kind]} andrew-reveal`}
                  data-num={figure.num}
                >
                  <b>{figure.label}</b>
                  <figcaption>{figure.caption}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
