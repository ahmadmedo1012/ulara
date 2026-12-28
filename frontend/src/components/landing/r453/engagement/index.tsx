import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { ArrowDownLeft, BookOpen, CalendarDays, ChartColumn, ClipboardCheck, FileText, FolderArchive, GraduationCap, LayoutGrid, MessageSquare, Plus, School, Send, UserCheck, Bell, ChevronLeft, ChevronRight, NotebookPen, Network, LibraryBig, Layers3, IdCard, UserRoundPlus } from 'lucide-react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { ROUTES } from '../../../../lib/routes';
import { AcademicDiagram, type AcademicDiagramSeat } from '../AcademicDiagram';
import './engagement.css';
import { useHeld } from '../held/useHeld';

// Atlas order: academic structure, daily teaching, then records and communication.
// Route evidence lives in the corresponding App.tsx route and page, not in demo data.
const capabilities = [
  { id: 'organization', name: 'هيكل الجامعة', detail: 'شجرة الوحدات', Icon: Network }, // institutionOrganization
  { id: 'faculties', name: 'الكليات والأقسام', detail: 'الأقسام حسب الكلية', Icon: School }, // adminFaculties
  { id: 'programs', name: 'البرامج الأكاديمية', detail: 'إصدارات الخطط', Icon: LibraryBig }, // institutionPrograms / institutionProgramDetail
  { id: 'courses', name: 'المقرّرات', detail: 'دليل المقرّرات', Icon: BookOpen }, // adminCourses / studentCourses
  { id: 'sections', name: 'الشُّعب', detail: 'مدرّس وفصل دراسي', Icon: Layers3 }, // adminCourses offerings / teacherSchedule
  { id: 'records', name: 'سجلّات الطلبة', detail: 'ملفّات وقيد دراسي', Icon: IdCard }, // institutionStudents
  { id: 'schedule', name: 'الجداول', detail: 'مواعيد المحاضرات', Icon: CalendarDays },
  { id: 'attendance', name: 'الحضور', detail: 'سجلّ الشُّعبة', Icon: UserCheck },
  { id: 'lectures', name: 'المحاضرات', detail: 'مشغّل الدروس', Icon: BookOpen },
  { id: 'materials', name: 'موادّ التعلّم', detail: 'ملفّات المقرّر', Icon: FileText }, // teacherMaterials / student course detail
  { id: 'assignments', name: 'الواجبات', detail: 'المهام والتسليمات', Icon: NotebookPen },
  { id: 'exams', name: 'الاختبارات', detail: 'إنشاء الاختبارات', Icon: ClipboardCheck },
  { id: 'grades', name: 'الدرجات', detail: 'النتائج والتقديرات', Icon: GraduationCap },
  { id: 'reports', name: 'التقارير', detail: 'المؤشّرات الأكاديمية', Icon: ChartColumn },
  { id: 'enrollment', name: 'التسجيل بالبرامج', detail: 'متابعة حالة القيد', Icon: UserRoundPlus }, // institutionStudents enrollment rail
  { id: 'notifications', name: 'الإشعارات', detail: 'تنبيهات الجامعة', Icon: Bell },
  { id: 'messages', name: 'المراسلة', detail: 'محادثات الحساب', Icon: MessageSquare },
  { id: 'archive', name: 'تنزيلات المقرّر', detail: 'تصفّح الملفات', Icon: FolderArchive }, // studentDownloads
] as const;

type R453CapabilityId = (typeof capabilities)[number]['id'];
type R453CapabilityWallProps = {
  icons?: Partial<Record<R453CapabilityId, ReactNode>>;
};

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const atlasViews = [
  { title: 'الهيكل', seat: 'atlas-organization', note: 'تتدرّج الوحدات من الكلية إلى القسم. وتربط الخطّة الأكاديمية بين البرنامج ومقرّراته.' },
  { title: 'التعلّم', seat: 'module-student', note: 'يصل الطالب من جدوله إلى محاضرات شُعبته وموادّها وواجباته ونتائجه.' },
  { title: 'التقييم', seat: 'teacher-assignments', note: 'يبقى الواجب وتسليمه وتصحيحه مرتبطًا بالشُّعبة التي يديرها المدرّس.' },
  { title: 'التواصل', seat: 'atlas-communication', note: 'تظهر تنبيهات الجامعة ومحادثات المستخدم في حسابه، ولا تصبح متاحة لحسابات الآخرين.' },
  { title: 'التقارير', seat: 'admin-reports', note: 'يُراجِع المخوّلون مؤشّرات المقرّر والتسجيل في المؤسّسة دون إظهار كشف درجات الشُّعبة في التقرير التجميعي.' },
] as const satisfies readonly { title: string; seat: AcademicDiagramSeat; note: string }[];

function CapabilityMap() {
  const noteId = useId();
  const [{ active, hasChanged }, setSelection] = useState({ active: 0, hasChanged: false });
  const view = atlasViews[active]!;
  const show = (index: number) => setSelection(previous => previous.active === index ? previous : { active: index, hasChanged: true });
  const held = useHeld(atlasViews.length, show);
  return <div ref={held.wrap} className="tl-held">
  <div ref={held.stage as RefObject<HTMLDivElement>} className="tl-held__stage tl-held__screen">
  <div className="r453-capabilities__map" data-terminal-arrival="rule">
    <div className="r453-capabilities__map-copy">
      <p className="r453-capabilities__map-kicker"><span aria-hidden="true">+</span> روابط المنظومة</p>
      <div className="r453-capabilities__map-views" role="group" aria-label="خرائط الإمكانات">
        {atlasViews.map((item, index) => <button
          type="button" key={item.seat} aria-pressed={index === active} aria-controls={noteId}
          onClick={() => { show(index); held.jumpTo(index); }}
        >{item.title}</button>)}
      </div>
      {/* Keep the live region mounted; only its visual caption enters with the drawing. */}
      <p id={noteId} className="r453-capabilities__map-note" role="status" aria-atomic="true">
        <span key={view.seat} className="r453-capabilities__map-caption" data-entering={hasChanged ? '' : undefined}>{view.note}</span>
      </p>
    </div>
    <div className="r453-capabilities__map-drawing"><AcademicDiagram key={view.seat} seat={view.seat} tone="light" responsiveLegend /></div>
  </div>
  </div>
  <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': atlasViews.length } as CSSProperties} />
  </div>;
}

export function R453CapabilityWall({ icons }: R453CapabilityWallProps) {
  const wall = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const node = wall.current;
    if (!node || !('IntersectionObserver' in window) || reducedMotion()) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('r453-capabilities__cell--enter');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.18 });
    Array.from(node.children).forEach((cell) => observer.observe(cell));
    return () => observer.disconnect();
  }, []);

  return (
    <section className="r453-capabilities r453-engagement" dir="rtl" id="r453-capabilities" aria-labelledby="r453-capabilities-title">
      <svg className="r453-capabilities__notch" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M151 0 C168 0 174 5 184 19 C195 34 201 40 218 40 H782 C799 40 805 34 816 19 C826 5 832 0 849 0 Z" />
      </svg>
      <div className="r453-capabilities__inner">
        <p className="r453-capabilities__atlas-label" data-terminal-arrival="copy"><span dir="ltr">ULARA / ATLAS</span><span aria-hidden="true">+</span></p>
        <h2 id="r453-capabilities-title" data-terminal-reveal>تعمل خلف كل ما تحتاجه الجامعة</h2>
        <p className="r453-capabilities__intro">من هيكل الجامعة إلى تفاصيل المقرّر، لكل خطوة مكانها في أُلارا.</p>
        <CapabilityMap />
        <ul className="r453-capabilities__grid" ref={wall}>
          {capabilities.map(({ id, name, detail, Icon }) => (
            <li key={id} className="r453-capabilities__cell">
              <span className="r453-capabilities__cross" aria-hidden="true" />
              <span className="r453-capabilities__item">
                <span className="r453-capabilities__icon" aria-hidden="true">{icons?.[id] ?? <Icon size={25} strokeWidth={1.45} />}</span>
                <span className="r453-capabilities__reel">
                  <span className="r453-capabilities__reel-inner"><span>{name}</span><span>{detail}</span></span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const features = [
  { id: 'student', label: 'للطالب', title: 'يومك الدراسي، في مكان واحد', description: 'انتقل من الجدول إلى المحاضرة، وافتح المواد وسلّم الواجبات وتابع درجاتك من مساحة واحدة. ترى ما ينتظرك بدل أن تبحث عنه بين الرسائل.', Icon: GraduationCap, tone: 'lime' },
  { id: 'teacher', label: 'للمدرّس', title: 'من إعداد المحاضرة إلى نشر الدرجة', description: 'نظّم الحضور ومواد المقرر، وأنشئ الواجبات والاختبارات، ثم راجع النتائج مع بقاء العمل مرتبطًا بالمقرر نفسه.', Icon: BookOpen, tone: 'gray' },
  { id: 'admin', label: 'للإدارة', title: 'صورة أوضح للعمل الأكاديمي', description: 'تابع التسجيل والجداول والتقارير من واجهة واحدة، وراجع مؤشرات العمل اليومي قبل الانتقال إلى تفاصيل كل مقرر أو جهة.', Icon: School, tone: 'petrol' },
  { id: 'campus', label: 'عبر الجامعة', title: 'كل الأدوار، ضمن منظومة واحدة', description: 'تلتقي رسائل الجامعة وإشعاراتها وتقاريرها مع العمل اليومي للطلبة والمدرّسين والإدارة. لكل دور واجهته، وللجامعة سياق مشترك.', Icon: LayoutGrid, tone: 'lime' },
] as const;

type R453FeatureId = (typeof features)[number]['id'];
type R453ExpandableCarouselProps = {
  media?: Partial<Record<R453FeatureId, ReactNode>>;
  moreHref?: Partial<Record<R453FeatureId, string>>;
  onActiveChange?: (feature: R453FeatureId) => void;
};

function notchPath(depth: number, center: number, w: number, h: number) {
  const x = Math.max(0, Math.min(depth, 20));
  const edge = Math.min(30, h * 0.06);
  const top = Math.max(h * 0.12, center - h * 0.15);
  const bottom = Math.min(h * 0.88, center + h * 0.15);
  // The left is the trailing edge in this RTL rail. The shoulders curve into
  // the vertical plateau; pointer motion only changes this local silhouette.
  return `M0 0 H${w} V${h} H0 V${bottom + edge} C0 ${bottom + edge * 0.5} ${x} ${bottom + edge * 0.5} ${x} ${bottom} V${top} C${x} ${top - edge * 0.5} 0 ${top - edge * 0.5} 0 ${top - edge} Z`;
}

function FeatureCard({ item, active, media, href, select }: {
  item: (typeof features)[number]; active: boolean; media?: ReactNode; href: string; select: () => void;
}) {
  const card = useRef<HTMLElement>(null);
  const raf = useRef(0);
  const state = useRef({ depth: 0, y: -1, targetY: -1, targetDepth: 0, time: 0 });
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => {
    if (!active) return;
    cancelAnimationFrame(raf.current);
    raf.current = 0;
    state.current = { depth: 0, y: -1, targetY: -1, targetDepth: 0, time: 0 };
    card.current?.style.removeProperty('--r453-card-clip');
  }, [active]);

  function follow(event: PointerEvent<HTMLElement>) {
    if (active || event.pointerType !== 'mouse' || reducedMotion()) return;
    const node = card.current;
    if (!node) return;
    const bounds = node.getBoundingClientRect();
    const { width: w, height: h } = bounds;
    const line = state.current;
    const leaving = event.type === 'pointerleave';
    line.targetDepth = leaving ? 0 : 20;
    if (!leaving) line.targetY = Math.max(h * 0.27, Math.min(h * 0.73, event.clientY - bounds.top));
    if (line.y < 0) line.y = line.targetY;
    if (raf.current) return;
    line.time = 0;
    const startDepth = line.depth;
    const goalDepth = line.targetDepth;
    let start = 0;
    const tick = (time: number) => {
      if (!start) start = time;
      const dt = line.time ? Math.min((time - line.time) / 1000, 0.05) : 1 / 60;
      line.time = time;
      line.y += (line.targetY - line.y) * (1 - Math.exp(-6 * dt));
      // A cubic-out opening is only active while there is pointer input.
      const elapsed = Math.min(1, (time - start) / 500);
      line.depth = goalDepth === line.targetDepth
        ? startDepth + (line.targetDepth - startDepth) * (1 - (1 - elapsed) ** 3)
        : line.depth + (line.targetDepth - line.depth) * (1 - Math.exp(-13 * dt));
      if (Math.abs(line.depth - line.targetDepth) < 0.12 && Math.abs(line.y - line.targetY) < 0.4) {
        line.depth = line.targetDepth;
        raf.current = 0;
        if (!line.depth) node.style.removeProperty('--r453-card-clip');
        else node.style.setProperty('--r453-card-clip', `path('${notchPath(line.depth, line.y, w, h)}')`);
        return;
      }
      node.style.setProperty('--r453-card-clip', `path('${notchPath(line.depth, line.y, w, h)}')`);
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  }

  const labelId = `r453-feature-tab-${item.id}`;
  const expandLabel = 'استعرض المزايا';
  return (
    <article
      ref={card} id={`r453-feature-panel-${item.id}`} aria-labelledby={labelId} role={active ? 'tabpanel' : undefined}
      data-terminal-expand data-terminal-expanded={active ? '' : undefined}
      className="r453-features__card" data-active={active} data-tone={item.tone} data-media={Boolean(media)}
      onPointerMove={follow} onPointerLeave={follow}
    >
      <div className="r453-features__card-surface">
        {!media && <div className="r453-features__motif" aria-hidden="true"><item.Icon strokeWidth={1} /><span><FileText strokeWidth={1} /><Send strokeWidth={1} /></span></div>}
        <div className="r453-features__card-body" data-held-fit={active ? '' : undefined} data-terminal-expand-content={active ? '' : undefined}>
          <p className="r453-features__tag">{item.label}</p>
          <h3>{item.title}</h3>
          {active && <p className="r453-features__description">{item.description}</p>}
          {media && <div className="r453-features__media" aria-hidden="true">{media}</div>}
          {active && <a className="r453-features__more" href={href} data-terminal-fill="lime" data-terminal-underline>المزيد <span className="r453-engagement__sr">عن تجربة {item.label}</span><ArrowDownLeft aria-hidden="true" size={19} /></a>}
        </div>
      </div>
      {!active && <button className="r453-features__open" type="button" onClick={select} aria-label={`${expandLabel} ${item.label}`}><span><Plus aria-hidden="true" size={20} /> {expandLabel}</span></button>}
    </article>
  );
}

export function R453ExpandableCarousel({ media, moreHref, onActiveChange }: R453ExpandableCarouselProps) {
  const [active, setActive] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const moved = useRef(false);
  const previousBoxes = useRef<DOMRect[]>([]);
  const cardAnimations = useRef<Animation[]>([]);

  // Commit the new layout once, then animate the visual difference on the
  // compositor. Unlike a width transition this does not reflow every frame.
  useLayoutEffect(() => {
    const node = rail.current;
    const before = previousBoxes.current;
    previousBoxes.current = [];
    if (!node || !before.length || reducedMotion()) return;
    const duration = getComputedStyle(node).getPropertyValue('--motion-duration-terminal-panel').trim();
    const easing = getComputedStyle(node).getPropertyValue('--motion-ease-terminal-expand').trim();
    const milliseconds = Number.parseFloat(duration) * (duration.endsWith('ms') ? 1 : 1000);
    if (!Number.isFinite(milliseconds) || !easing) return;
    cardAnimations.current = Array.from(node.children).flatMap((element, index) => {
      if (!(element instanceof HTMLElement) || typeof element.animate !== 'function') return [];
      const from = before[index];
      const to = element.getBoundingClientRect();
      if (!from?.width || !from.height || !to.width || !to.height) return [];
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      const sx = from.width / to.width;
      const sy = from.height / to.height;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(1 - sx) < .01 && Math.abs(1 - sy) < .01) return [];
      return [element.animate([
        { transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
        { transformOrigin: 'top left', transform: 'none' },
      ], { duration: milliseconds, easing })];
    });
  }, [active]);

  const held = useHeld(features.length, (step) => show(step));

  function select(index: number, moveFocus = false) {
    show(index, moveFocus);
    held.jumpTo(Math.max(0, Math.min(index, features.length - 1)));
  }

  function show(index: number, moveFocus = false) {
    const next = Math.max(0, Math.min(index, features.length - 1));
    if (next !== active) {
      const node = rail.current;
      previousBoxes.current = !node || reducedMotion() ? [] : Array.from(node.children, element => element.getBoundingClientRect());
      for (const animation of cardAnimations.current) animation.cancel();
      cardAnimations.current = [];
      moved.current = true;
      setActive(next);
      const selected = features[next];
      if (selected) onActiveChange?.(selected.id);
    }
    if (moveFocus) tabs.current[next]?.focus({ preventScroll: true });
    const tab = tabs.current[next];
    if (tab?.parentElement) {
      const strip = tab.parentElement;
      const a = strip.getBoundingClientRect();
      const b = tab.getBoundingClientRect();
      if (b.left < a.left || b.right > a.right) strip.scrollBy?.({ left: (b.left + b.right - a.left - a.right) / 2, behavior: 'auto' });
    }
  }

  useEffect(() => {
    if (!moved.current) return;
    const node = rail.current;
    if (!node) return;
    const align = (smooth: boolean) => {
      const selected = node.children[active];
      if (!selected) return;
      const inset = parseFloat(getComputedStyle(node).paddingInlineStart) || 0;
      const desiredRight = node.getBoundingClientRect().right - inset;
      // Use layout offsets, not transient FLIP transform boxes.
      const offset = selected instanceof HTMLElement ? selected.offsetLeft + selected.offsetWidth - node.scrollLeft - (node.clientWidth - inset) : selected.getBoundingClientRect().right - desiredRight;
      node.scrollBy?.({ left: offset, behavior: smooth ? 'smooth' : 'auto' });
    };
    const reduce = reducedMotion();
    const frame = requestAnimationFrame(() => align(!reduce));
    const settle = reduce ? 0 : window.setTimeout(() => align(true), 620);
    return () => { cancelAnimationFrame(frame); if (settle) clearTimeout(settle); };
  }, [active]);

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = (active + 1) % features.length; break;
      case 'ArrowRight': next = (active + features.length - 1) % features.length; break;
      case 'Home': next = 0; break;
      case 'End': next = features.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next, true);
  }

  return (
    <div ref={held.wrap} className="tl-held">
    <section ref={held.stage} className="r453-features r453-engagement tl-held__stage" id="r453-features" dir="rtl" aria-labelledby="r453-features-title">
      <div className="r453-features__intro" data-terminal-arrival="rule">
        <h2 id="r453-features-title" data-terminal-reveal>منصّة واحدة، وتجربة لكل دور</h2>
        <p>استعرض ما يراه الطالب والمدرّس والإدارة، وكيف تتصل أعمالهم داخل الجامعة.</p>
      </div>
      <div className="r453-features__layout">
        <div role="tablist" aria-label="مزايا أُلارا حسب الدور" className="r453-features__tabs" data-held-anchor>
          {features.map((item, i) => (
            <button key={item.id} type="button" role="tab" id={`r453-feature-tab-${item.id}`} aria-selected={active === i}
              tabIndex={active === i ? 0 : -1} aria-controls={`r453-feature-panel-${item.id}`} onKeyDown={onTabKey}
              ref={node => { tabs.current[i] = node; }} onClick={() => select(i)}>{item.label}</button>
          ))}
        </div>
        <div ref={rail} className="r453-features__rail" aria-label="المزايا حسب الدور">
          {features.map((item, i) => (
            <FeatureCard key={item.id} item={item} active={active === i} media={media?.[item.id]} href={moreHref?.[item.id] ?? ROUTES.capabilities} select={() => select(i, true)} />
          ))}
        </div>
        <div className="r453-features__arrows">
          <bdi className="r453-features__index" dir="ltr" aria-hidden="true">0{active + 1} / 0{features.length}</bdi>
          <button type="button" aria-label="الميزة السابقة" disabled={active === 0} onClick={() => select(active - 1)}><ChevronRight aria-hidden="true" size={21} /></button>
          <button type="button" aria-label="الميزة التالية" disabled={active === features.length - 1} onClick={() => select(active + 1)}><ChevronLeft aria-hidden="true" size={21} /></button>
        </div>
      </div>
    </section>
    <div ref={held.run} className="tl-held__run" aria-hidden="true" style={{ '--tl-held-steps': features.length } as CSSProperties} />
    </div>
  );
}
