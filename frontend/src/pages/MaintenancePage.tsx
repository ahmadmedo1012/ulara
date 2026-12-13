/**
 * MaintenancePage — the routed maintenance surface (R320 cycle-3,
 * PAGES-GAP P2-4).
 *
 * Ships DISABLED-BY-DEFAULT: no maintenance flag exists in the
 * backend yet (PAGES-GAP's honest finding), so nothing links here and
 * nothing redirects to it — the route exists so (a) the gate can
 * capture the designed state, (b) the future flag has a ready,
 * designed destination, and (c) ops can link it manually during a
 * planned window. The copy is honest about what maintenance means on
 * an experimental platform: a pause, not data loss.
 *
 * r422-a15 — chrome parity with /404: the sheet now rides PublicShell
 * (the same warm nav + footer + theme control) and the T5 error-plate
 * seats (p369-t5-err ground, arch illustration seat, PageHead,
 * StickyCta thumb-zone way home) instead of the bare full-bleed
 * ErrorSheetPage frame, which remains the /403 + /500 register. The
 * server-waking scene keeps its own reserved seat ratio
 * (errors.css, data-ill) so the lazy svg chunk cannot shift layout.
 */
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Glyph } from '../components/icons';
import { Illustration } from '../components/illustrations/Illustration';
import { usePageTitle } from '../hooks/usePageTitle';
import { PublicShell } from '../components/landing/r369/pages/PublicShell';
/* r420 P5 · kinetic display title — words rise on view. */
import { KineticHeading } from '../components/kinetic/KineticHeading';
/* r420 P5 · the way home, pinned in the phone thumb zone. */
import { StickyCta } from './public-kit/StickyCta';
import { PageHead } from '../components/landing/r369/pages/sections';
import '../styles/errors.css';
import '../styles/public/public-editorial.css';

export default function MaintenancePage() {
  usePageTitle('صيانة دورية');
  /* r420 A6 (404 grammar): the sticky bar repeats this primary — it
     retires while the in-flow button is on screen. */
  const primaryRef = useRef<HTMLElement | null>(null);
  return (
    <PublicShell>
      <div className="p369-t5 p369-t5-err">
        <div className="p369-notfound-ill gfx-arch-plate" data-ill="server-waking" aria-hidden="true">
          <Illustration name="server-waking" />
        </div>
        <PageHead
          n="…"
          icon="clock"
          kicker="صيانة دورية"
          title={<KineticHeading className="kh-cine" text="أُلارا في صيانة قصيرة" />}
          lead="أوقفنا الخدمة مؤقتًا لتحديثٍ دوري. بياناتك محفوظة ولن يُفقد شيء؛ عُد بعد قليل وستجد كل شيء في مكانه."
          actions={(
            <>
              <Link to="/" className="w369-btn w369-btn-primary" ref={(el) => { primaryRef.current = el; }}>
                العودة إلى الرئيسية
                <Glyph name="arrowLeft" size={16} />
              </Link>
              <Link to="/auth" className="w369-btn w369-btn-ghost">تسجيل الدخول</Link>
            </>
          )}
        />
        {/* The honest fine print (R320): this sheet never opens on its
            own today; it exists for planned maintenance windows. */}
        <p className="w369-lead">هذه الصفحة لا تُفتح تلقائيًا في الوضع الحالي؛ تُستخدم أثناء نوافذ الصيانة المخطّطة فقط.</p>
      </div>
      <StickyCta twinRef={primaryRef}>
        <Link to="/" className="w369-btn w369-btn-primary">
          العودة إلى الرئيسية
          <Glyph name="arrowLeft" size={16} />
        </Link>
      </StickyCta>
    </PublicShell>
  );
}
