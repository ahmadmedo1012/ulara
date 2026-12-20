import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, ArrowUpLeft, ChevronDown, Menu, X } from 'lucide-react';
import { Icon } from '../../Icon';
import { ROUTES } from '../../../lib/routes';
import { acquireScrollLock, releaseScrollLock } from '../../../lib/scrollLock';

type Door = { label: string; to: string };
const AREAS = [
  { label: 'المنصّة', links: [{ label: 'كيف تعمل أُلارا', to: '#product' }, { label: 'إمكانات المنصّة', to: '/capabilities' }] },
  { label: 'الأدوار', links: [{ label: 'الطالب', to: '#entry-student' }, { label: 'المدرّس', to: '#entry-teacher' }, { label: 'إدارة الجامعة', to: '#institutions' }] },
  { label: 'المزايا', links: [{ label: 'خطوات العمل', to: '#journey' }, { label: 'حاسبة الوقت', to: '#calculator' }, { label: 'مسارات الاستخدام', to: '#possibilities' }] },
  { label: 'الموارد', links: [{ label: 'الدليل', to: '/help' }, { label: 'تطبيق الجوال', to: '/app' }, { label: 'الأسئلة الشائعة', to: '#faq' }] },
] satisfies { label: string; links: Door[] }[];

function DoorLink({ label, to, onClick }: Door & { onClick?: () => void }) {
  return to.startsWith('#')
    ? <a href={to} onClick={onClick}>{label}</a>
    : <Link to={to} onClick={onClick}>{label}</Link>;
}

function Wordmark() {
  return <Link className="tl-wordmark" to={ROUTES.root} aria-label="أُلارا، الصفحة الرئيسية">
    <span className="tl-wordmark-mark" aria-hidden="true" />
    <span>أُلارا</span>
  </Link>;
}

export function Notch({ tone = 'white' }: { tone?: 'white' | 'lime' | 'petrol' }) {
  return <svg data-terminal-notch data-tone={tone} className="tl-notch" viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path fill="currentColor" d="M0 40H145C155 40 162 36 170 29L192 10C200 3 208 0 220 0H780C792 0 800 3 808 10L830 29C838 36 845 40 855 40H1000Z" />
  </svg>;
}

export function TerminalHeader() {
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [mobile, setMobile] = useState(false);
  const [light, setLight] = useState(false);

  useEffect(() => {
    const root = header.current?.closest('.terminal-home');
    if (!root) return;
    const sections = [...root.querySelectorAll<HTMLElement>('[data-terminal-surface]')];
    let bands: { top: number; light: boolean }[] = [];
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY + (header.current?.offsetTop ?? 0) + (header.current?.offsetHeight ?? 0) / 2;
      let ink = false;
      for (const band of bands) {
        if (band.top > y) break;
        ink = band.light;
      }
      setLight(ink);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    const measure = () => {
      const y = window.scrollY;
      bands = sections.map((section) => ({ top: y + section.getBoundingClientRect().top, light: section.dataset.terminalSurface === 'light' }));
      onScroll();
    };
    measure();
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    sections.forEach((section) => resize?.observe(section));
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      resize?.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    if (expanded == null) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setExpanded(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [expanded]);

  useEffect(() => {
    if (!mobile) return;
    acquireScrollLock('terminal-home-menu');
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => { if (wide.matches) menu.current?.close(); };
    wide.addEventListener('change', onWide);
    return () => {
      wide.removeEventListener('change', onWide);
      releaseScrollLock('terminal-home-menu');
    };
  }, [mobile]);

  const closeMobile = (restoreFocus = true) => {
    menu.current?.close();
    // Restore the viewport before a hash link performs its native jump.
    releaseScrollLock('terminal-home-menu');
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  };
  return <>
    <a className="tl-skip" href="#main">تخطَّ إلى المحتوى</a>
    <header className="tl-header" data-terminal-section="S0" ref={header} data-tone={light ? 'light' : 'dark'}>
      <Wordmark />
      <nav className="tl-topnav" aria-label="التنقّل الرئيسي" onKeyDown={(e) => {
        if (e.key !== 'Escape' || expanded == null) return;
        e.preventDefault();
        header.current?.querySelector<HTMLButtonElement>(`[aria-controls="tl-drop-${expanded}"]`)?.focus();
        setExpanded(null);
      }} onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(null);
      }}>
        {AREAS.map((area, i) => <div className="tl-nav-item" key={area.label}>
          <button type="button" aria-controls={`tl-drop-${i}`} aria-expanded={expanded === i} onClick={() => setExpanded(expanded === i ? null : i)}>
            {area.label}<Icon icon={ChevronDown} size={13} />
          </button>
          <div className="tl-nav-panel" id={`tl-drop-${i}`} hidden={expanded !== i}>
            {area.links.map((door) => <DoorLink key={door.to} {...door} onClick={() => setExpanded(null)} />)}
          </div>
        </div>)}
        <Link to="/about">من نحن</Link>
      </nav>
      <div className="tl-header-actions">
        <Link data-terminal-fill className="terminal-button tl-button tl-button--lime" to={ROUTES.authRegister}>ابدأ الآن <Icon icon={ArrowUpLeft} size={16} /></Link>
        <Link data-terminal-fill className="terminal-button tl-button tl-button--white" to={ROUTES.auth}>تسجيل الدخول</Link>
        <a data-terminal-fill className="terminal-button tl-button tl-button--quiet" href="#contact">تواصل معنا</a>
      </div>
      <Link data-terminal-fill className="terminal-button tl-button tl-button--lime tl-mobile-cta" to={ROUTES.authRegister}>ابدأ الآن</Link>
      <button ref={trigger} type="button" className="tl-menu-trigger" aria-label="فتح القائمة" aria-controls="tl-mobile-menu" aria-haspopup="dialog" aria-expanded={mobile} onClick={() => {
        if (!menu.current?.open) menu.current?.showModal();
        setMobile(Boolean(menu.current?.open));
      }}><Icon icon={Menu} size={27} /></button>
    </header>
    <dialog id="tl-mobile-menu" className="tl-mobile-menu" ref={menu} aria-labelledby="tl-mobile-title" onClose={() => setMobile(false)}>
      <div className="tl-menu-head"><h2 id="tl-mobile-title">أُلارا</h2><button type="button" aria-label="إغلاق القائمة" onClick={() => closeMobile()}><Icon icon={X} size={28} /></button></div>
      <nav aria-label="التنقّل على الجوال">
        {AREAS.map((area, i) => <details key={area.label}><summary><bdi className="tl-mono">0{i + 1}</bdi>{area.label}<Icon icon={ChevronDown} size={22} /></summary>
          <div className="tl-mobile-submenu">{area.links.map((door) => <DoorLink key={door.to} {...door} onClick={() => closeMobile(false)} />)}</div></details>)}
        <a className="tl-menu-about" href="#contact" onClick={() => closeMobile(false)}>تواصل معنا <Icon icon={ArrowUpLeft} size={22} /></a>
        <Link className="tl-menu-about" to="/about" onClick={() => closeMobile(false)}>من نحن <Icon icon={ArrowUpLeft} size={22} /></Link>
      </nav>
      <div className="tl-menu-actions">
        <Link data-terminal-fill className="terminal-button tl-button tl-button--lime" to={ROUTES.authRegister} onClick={() => closeMobile(false)}>ابدأ الآن <Icon icon={ArrowUpLeft} size={16} /></Link>
        <Link data-terminal-fill className="terminal-button tl-button tl-button--white" to={ROUTES.auth} onClick={() => closeMobile(false)}>تسجيل الدخول</Link>
      </div>
    </dialog>
  </>;
}

const FOOTER = [
  { name: 'المنصّة', links: [{ label: 'الإمكانات', to: '/capabilities' }, { label: 'الكلّيات', to: ROUTES.colleges }, { label: 'خطوات العمل', to: '#journey' }, { label: 'حاسبة الوقت', to: '#calculator' }] },
  { name: 'الأدوار', links: AREAS[1]!.links },
  { name: 'الموارد', links: AREAS[3]!.links },
  { name: 'الشركة', links: [{ label: 'من نحن', to: '/about' }, { label: 'تواصل معنا', to: '/contact' }, { label: 'الخصوصية', to: '/legal/privacy' }, { label: 'الشروط', to: '/legal/terms' }, { label: 'إمكانية الوصول', to: '/legal/accessibility' }] },
];

export function TerminalFooter() {
  return <footer className="tl-footer" data-terminal-section="S11" data-terminal-surface="dark">
    <Notch tone="petrol" />
    <svg className="tl-footer-lines" viewBox="0 0 960 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M-40 ${245 + i * 12}C170 ${230 - i * 7} 164 ${26 + i * 11} 414 ${58 + i * 13}S750 ${252 - i * 5} 1000 ${14 + i * 12}`} />)}
      </g>
    </svg>
    <div className="tl-footer-cta tl-frame" data-terminal-arrival="copy">
      <p className="tl-mono tl-kicker">الحياة الجامعية في مكان واحد</p>
      <h2 data-terminal-reveal="dark">لنبنِ جامعة المستقبل.</h2>
      <Link data-terminal-fill className="terminal-button tl-button tl-button--glass" to={ROUTES.authRegister}>ابدأ الآن <Icon icon={ArrowUpLeft} size={19} /></Link>
    </div>
    <div className="tl-footer-grid tl-frame">
      <div className="tl-footer-brand"><Wordmark /><p>منصّة عربية للجامعات ومؤسسات التعليم العالي.</p><p className="tl-footer-demo"><span aria-hidden="true">+</span> الأرقام والبيانات في العروض عيّنات توضيحية.</p></div>
      {FOOTER.map((group) => <nav key={group.name} aria-label={`تذييل ${group.name}`}><h3 className="tl-mono">{group.name}</h3>
        {group.links.map((door) => <DoorLink key={door.to} {...door} />)}
      </nav>)}
    </div>
    <div className="tl-footer-fine tl-frame">
      <span>© <bdi>{new Date().getFullYear()}</bdi> أُلارا. جميع الحقوق محفوظة.</span>
      <div className="tl-footer-fine-links"><Link to="/legal/security">الأمان</Link><a href="#top">إلى الأعلى <Icon icon={ArrowUp} size={14} /></a></div>
    </div>
  </footer>;
}
