/**
 * HeaderMenu — the fixed RTL menu band (Phase 3, §5).
 *
 * Right: the Ulara mark + the audio equalizer. Centre: the free chapter menu
 * on a paper pill ("تجربة أُلارا") with the permanent "ابدأ الآن" CTA. Left:
 * login and the theme switch. On <=520px the long labels drop, the CTA and
 * the menu button stay. Every route is the canonical ROUTES seat.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Volume2, VolumeX, Menu as MenuIcon, X } from 'lucide-react';
import { Icon } from '../../../Icon';
import { Logo } from '../../../../brand';
import { ThemeToggle } from '../../../layout/ThemeToggle';
import { ROUTES } from '../../../../lib/routes';
import { PerlinBorder } from './PerlinBorder';
import { CHAPTERS, type ChapterMeta } from '../chapters';

export interface HeaderMenuProps {
  audioOn: boolean;
  audioLevel?: number;
  onToggleAudio: () => void;
  onSkip: () => void;
  skipLabel: string;
  chapters: readonly ChapterMeta[];
  currentChapter: number;
  onChapter: (index: number) => void;
}

export function AudioEqualizer({ on, level = 0 }: { on: boolean; level?: number }) {
  return (
    <span className={`exp-eq${on ? ' is-on' : ''}`} aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <i
          key={i}
          style={{
            animationDelay: `${i * 90}ms`,
            ...(on ? { transform: `scaleY(${(0.35 + level * 0.65).toFixed(3)})` } : null),
          }}
        />
      ))}
    </span>
  );
}

export function HeaderMenu({
  audioOn,
  audioLevel = 0,
  onToggleAudio,
  onSkip,
  skipLabel,
  chapters,
  currentChapter,
  onChapter,
}: HeaderMenuProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const active = chapters[currentChapter] ?? CHAPTERS[0]!;

  return (
    <header className="exp-header">
      <div className="exp-header-start">
        <a href="#exp-stage" className="exp-skip-link" onClick={onSkip}>
          تخطَّ إلى المحتوى
        </a>
        <Link to={ROUTES.root} className="exp-brand" aria-label="أُلارا — الرئيسية">
          <Logo variant="lockup" size={28} />
        </Link>
        <button
          type="button"
          className="exp-icon-btn"
          onClick={onToggleAudio}
          aria-label={audioOn ? 'كتم الصوت' : 'تشغيل الصوت'}
          aria-pressed={audioOn}
        >
          <Icon icon={audioOn ? Volume2 : VolumeX} size={18} />
          <AudioEqualizer on={audioOn} level={audioLevel} />
        </button>
      </div>

      <div className="exp-header-center" ref={menuRef}>
        <div className="exp-menu-pill">
          <PerlinBorder seed={11} />
          <button
            type="button"
            className="exp-menu-trigger"
            aria-label="فصول الحكاية"
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => setOpen((v) => !v)}
          >
            تجربة أُلارا
            <Icon icon={open ? X : MenuIcon} size={16} />
          </button>
          {open && (
            <div className="exp-menu-panel" role="menu" aria-label="فصول الحكاية">
              <p className="exp-menu-caption">الفصل {active.index + 1} من {chapters.length} — {active.title}</p>
              <div className="exp-menu-chapters">
                {chapters.map((chapter) => (
                  <button
                    key={chapter.index}
                    type="button"
                    role="menuitemradio"
                    aria-checked={chapter.index === currentChapter}
                    className={`exp-menu-chapter${chapter.index === currentChapter ? ' is-active' : ''}`}
                    onClick={() => {
                      onChapter(chapter.index);
                      setOpen(false);
                    }}
                  >
                    <span className="exp-menu-num">{chapter.index + 1}</span>
                    <span>{chapter.title}</span>
                  </button>
                ))}
              </div>
              <button type="button" className="exp-menu-read" onClick={onSkip}>
                وضع القراءة الكامل
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          className="exp-btn-primary exp-menu-start"
          onClick={() => navigate(ROUTES.authRegister)}
        >
          ابدأ الآن
        </button>
      </div>

      <nav className="exp-header-actions" aria-label="التنقّل السريع">
        <ThemeToggle />
        <button type="button" className="exp-btn-ghost" onClick={onSkip}>
          {skipLabel}
        </button>
        <Link to={ROUTES.auth} className="exp-btn-ghost">
          دخول
        </Link>
        <Link to={ROUTES.authRegister} className="exp-btn-primary">
          ابدأ
        </Link>
      </nav>
    </header>
  );
}
