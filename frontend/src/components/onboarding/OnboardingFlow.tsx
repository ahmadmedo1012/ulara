/** Web dashboard tour. AppShell and the shared hook own opening and persistence. */
import { useTenantWords } from '../../hooks/useTenantWords';
import { useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Compass } from 'lucide-react';
import { useMe } from '../../hooks/useAuth';
import { useOnboardingState } from '../../hooks/useOnboardingState';
import type { AppRole } from '../../stores/auth.store';
import { Modal } from '../overlays/Modal';
import { TourArtwork } from '../illustrations/TourArtwork';
import '../../styles/shell/onboarding-tour.css';

const STEPS = ['مساحة العمل', 'جدول اليوم', 'المتابعة', 'دورك'] as const;

const INTRO = [
  {
    headline: 'أهلاً بك في أُلارا',
    body: 'مساحة عمل لجامعتك تجمع المقررات والجداول والمهام. ابدأ من لوحتك للوصول إلى ما يخصّ دورك.',
    hint: 'لوحة التحكم هي نقطة البداية.',
    artwork: 'من الجامعة إلى مساحة عملك',
  },
  {
    headline: 'اعرف ما ينتظرك اليوم',
    body: 'راجع جدولك والمواعيد القادمة. ميّز بين موعد المحاضرة وموعد تسليم المهمة، ثم افتح التفاصيل من لوحتك.',
    hint: 'ابدأ من الجدول أو التقويم.',
    artwork: 'موعد المحاضرة وموعد التسليم',
  },
  {
    headline: 'تابع ما أُنجز وما بقي',
    body: 'افتح المقرر أو مساحة المتابعة التي يتيحها دورك. راجع حالة العمل وما سُجّل من نتائج قبل اتخاذ الخطوة التالية.',
    hint: 'العمل المعلّق ليس نتيجة نهائية.',
    artwork: 'من العمل المطلوب إلى النتيجة المسجّلة',
  },
] as const;

const ROLE_STEP: Record<AppRole, { headline: string; body: string; hint: string; artwork: string }> = {
  STUDENT: {
    headline: 'مرحباً يا طالب',
    body: 'ابدأ من لوحة الطالب. افتح مقرراتك، راجع واجباتك، وارجع إلى النتائج المسجّلة عند الحاجة.',
    hint: 'مقرراتي، الواجبات، النتائج', artwork: 'مساحة الطالب',
  },
  TEACHER: {
    headline: 'مرحباً بك أستاذنا',
    body: 'ابدأ من لوحة المدرّس. اختر مقرراً وشعبة لتتابع الحضور والمواد والتقييم في سياقها الصحيح.',
    hint: 'المقررات، الحضور، التقييم', artwork: 'مساحة المدرّس',
  },
  ADMIN: {
    headline: 'مرحباً بك في إدارة المؤسسة',
    body: 'ابدأ من لوحة الإدارة. راجع المؤسسة والنطاق الحاليين قبل فتح ملفات الأشخاص أو البنية الأكاديمية أو الصلاحيات.',
    hint: 'المؤسسة، الأشخاص، الصلاحيات', artwork: 'مساحة إدارة المؤسسة',
  },
  QUALITY: {
    headline: 'مرحباً بك في فريق الجودة',
    body: 'ابدأ من لوحة الجودة. راجع المقررات والمؤشرات والتقارير المتاحة ضمن نطاقك، وانتبه لما يُعرض على أنه تقدير.',
    hint: 'المقررات، المؤشرات، التقارير', artwork: 'مساحة الجودة',
  },
  OWNER: {
    headline: 'مرحباً يا مدير المنصة',
    body: 'ابدأ من لوحة المنصّة. راجع حالة الخدمات والتنبيهات والمؤسسات، وافتح تفاصيل كل إشارة قبل اتخاذ إجراء.',
    hint: 'حالة الخدمات، التنبيهات، المؤسسات', artwork: 'مساحة إدارة المنصّة',
  },
};

/* A training provider's words for the steps that speak of a university. */
const PROVIDER_COPY: Record<string, string> = {
  'مساحة عمل لجامعتك تجمع المقررات والجداول والمهام. ابدأ من لوحتك للوصول إلى ما يخصّ دورك.': 'مساحة عمل لمركزك تجمع الدورات والجداول والمهام. ابدأ من لوحتك للوصول إلى ما يخصّ دورك.',
  'من الجامعة إلى مساحة عملك': 'من المركز إلى مساحة عملك',
  'افتح المقرر أو مساحة المتابعة التي يتيحها دورك. راجع حالة العمل وما سُجّل من نتائج قبل اتخاذ الخطوة التالية.': 'افتح الدورة أو مساحة المتابعة التي يتيحها دورك. راجع حالة العمل وما سُجّل من نتائج قبل اتخاذ الخطوة التالية.',
  'مرحباً يا طالب': 'مرحباً يا متدرّب',
  'ابدأ من لوحة الطالب. افتح مقرراتك، راجع واجباتك، وارجع إلى النتائج المسجّلة عند الحاجة.': 'ابدأ من لوحة المتدرّب. افتح دوراتك، راجع واجباتك، وارجع إلى النتائج المسجّلة عند الحاجة.',
  'مقرراتي، الواجبات، النتائج': 'دوراتي، الواجبات، النتائج',
  'مساحة الطالب': 'مساحة المتدرّب',
  'مرحباً بك أستاذنا': 'مرحباً بك مدرّبنا',
  'ابدأ من لوحة المدرّس. اختر مقرراً وشعبة لتتابع الحضور والمواد والتقييم في سياقها الصحيح.': 'ابدأ من لوحة المدرّب. اختر دورة وشعبة لتتابع الحضور والمواد والتقييم في سياقها الصحيح.',
  'المقررات، الحضور، التقييم': 'الدورات، الحضور، التقييم',
  'مساحة المدرّس': 'مساحة المدرّب',
  'ابدأ من لوحة الجودة. راجع المقررات والمؤشرات والتقارير المتاحة ضمن نطاقك، وانتبه لما يُعرض على أنه تقدير.': 'ابدأ من لوحة الجودة. راجع الدورات والمؤشرات والتقارير المتاحة ضمن نطاقك، وانتبه لما يُعرض على أنه تقدير.',
  'المقررات، المؤشرات، التقارير': 'الدورات، المؤشرات، التقارير',
};

export function OnboardingFlow() {
  const words = useTenantWords({ passive: true });
  const { isOpen, currentFrame, next, prev, skip, finish } = useOnboardingState();
  const { data: me } = useMe();
  const role = me?.role ?? 'STUDENT';
  // The direction changes only when the frame does, so an unrelated re-render
  // cannot flip it and replay the slide. A closing dialog keeps its last frame.
  const [shown, setShown] = useState({ isOpen, frame: currentFrame, direction: 'forward' });
  if (shown.isOpen !== isOpen || (isOpen && shown.frame !== currentFrame)) {
    setShown({
      isOpen,
      frame: isOpen ? currentFrame : shown.frame,
      direction: !isOpen ? shown.direction : shown.isOpen && currentFrame < shown.frame ? 'back' : 'forward',
    });
  }
  const { frame, direction } = shown;
  const ctaRef = useRef<HTMLButtonElement | null>(null);
  const readingRef = useRef<HTMLDivElement | null>(null);
  const isFirst = frame === 0;
  const isLast = frame === 3;
  const base = isLast ? ROLE_STEP[role] : INTRO[frame]!;
  const word = (text: string) => (words.provider ? PROVIDER_COPY[text] ?? text : text);
  const copy = { headline: word(base.headline), body: word(base.body), hint: word(base.hint), artwork: word(base.artwork) };

  const advance = () => {
    if (isLast) finish();
    else {
      ctaRef.current?.focus({ preventScroll: true });
      next();
    }
  };
  const back = () => {
    if (isFirst) return;
    // Back becomes disabled on the first frame. Move focus to the stable
    // primary action before changing frames, with no competing focus timer.
    ctaRef.current?.focus({ preventScroll: true });
    prev();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
    const reading = readingRef.current;
    if (reading && reading.scrollHeight > reading.clientHeight && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(event.key)) {
      event.preventDefault();
      const sign = event.key.endsWith('Down') ? 1 : -1;
      const fraction = event.key.startsWith('Page') ? 0.85 : 0.15;
      reading.scrollTop += sign * reading.clientHeight * fraction;
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (event.repeat) return;
    const forwardKey = event.currentTarget.closest('[dir]')?.getAttribute('dir') === 'ltr' ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === forwardKey) advance();
    else back();
  };

  return (
    <Modal
      open={isOpen}
      onClose={skip}
      ariaLabel={copy.headline}
      labelledById="onboarding-flow-title"
      describedById="onboarding-flow-body"
      closeOnOverlayClick={false}
    >
      <div className="onboarding-flow" data-frame={frame} onKeyDown={onKeyDown}>
        <header className="onboarding-flow-skip-row">
          <p className="onboarding-flow-label"><Compass aria-hidden="true" /> جولة أُلارا</p>
          <button type="button" className="onboarding-flow-skip" data-close-button onClick={skip}>تخطّي</button>
        </header>

        <ol className="onboarding-flow-progress" role="list" aria-label="خطوات الجولة">
          {STEPS.map((step, index) => (
            <li key={step} aria-current={index === frame ? 'step' : undefined} data-complete={index < frame || undefined}>
              <bdi aria-hidden="true">0{index + 1}</bdi><span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="onboarding-flow-reading" key={frame} ref={readingRef}>
          <div className="onboarding-flow-frame" data-frame-direction={direction}>
            <div className="onboarding-flow-copy">
              <p className="onboarding-flow-step" aria-hidden="true">الخطوة <bdi>0{frame + 1} / 04</bdi></p>
              <h2 id="onboarding-flow-title" className="onboarding-flow-headline">{copy.headline}</h2>
              <p id="onboarding-flow-body" className="onboarding-flow-body">{copy.body}</p>
              <p className="onboarding-flow-hint">{copy.hint}</p>
            </div>
            <TourArtwork frame={frame} role={role} caption={copy.artwork} />
          </div>
        </div>

        <footer className="onboarding-flow-actions">
          <button type="button" className="onboarding-flow-control" onClick={back} disabled={isFirst}>
            <ArrowRight aria-hidden="true" /> السابق
          </button>
          <button type="button" className="onboarding-flow-control onboarding-flow-primary" onClick={advance} ref={ctaRef}>
            {isLast ? 'لنبدأ' : 'التالي'} {isLast ? <Check aria-hidden="true" /> : <ArrowLeft aria-hidden="true" />}
          </button>
        </footer>

        {/* Keep this same DOM node across keyed frame changes. */}
        <p className="sr-only" role="status" aria-live="polite">
          {`الإطار ${frame + 1} من ${STEPS.length}: ${copy.headline}. ${copy.body}`}
        </p>
      </div>
    </Modal>
  );
}
