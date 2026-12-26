import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { toast } from '../../lib/toast';
import { needsInstitutionChoice, useAuthStore, type AppRole } from '../../stores/auth.store';
import { ROLE_HOME } from '../../lib/roleHome';
import { ROUTES } from '../../lib/routes';
import { useSessionRestore } from '../../hooks/useAuth';
import { api, restoreAuthSession } from '../../lib/api';
import { queryClient } from '../../lib/queryClient';
import { HydrationSplash } from '../HydrationSplash';
import { useLoaderState } from '../../lib/loaderOrchestrator';


/* r360 F1 — ProtectedRoute moved OUT of AppShell.tsx (its birth file).
 * App.tsx needs this guard statically on every route branch, but the
 * AppShell component it shared a file with drags the entire
 * authenticated shell tree (Sidebar/Topbar/BottomNav/CommandPalette/
 * onboarding/feedback + nav's lucide icons) into the ENTRY chunk —
 * ~110KB of code the public routes (landing, auth, guest colleges)
 * never mount. App.tsx now lazy-imports AppShell; this file keeps
 * only the guard's own small closure. The guard's behavior is
 * byte-identical to the AppShell.tsx original (the same hydration
 * window, the same denied-role notice, the same navigation). */

const DENIED_ROLE_MESSAGE = 'هذه الصفحة غير متاحة لدور حسابك. أُعيدك إلى لوحتك.'; /* the AppShell.tsx original's own wording (byte-identical) */

function DeniedRoleNotice() {
  const announced = useRef(false);

  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    toast.info(DENIED_ROLE_MESSAGE);
  }, []);
  return null;
}

/** Only one full-screen loading surface may own the screen. */
export function SessionRestoreSurface() {
  const loader = useLoaderState();
  const failed = useAuthStore((s) => s.restoreFailed);
  if (loader.fullscreen !== null) return null;
  return failed ? <SessionRestoreFailed /> : <HydrationSplash />;
}

/** The server never answered about the session: retry, or leave on purpose
 *  (a shared machine must not be stuck on someone else's session). */
function SessionRestoreFailed() {
  const retry = () => {
    useAuthStore.setState({ restoreFailed: false });
    void restoreAuthSession();
  };
  // Local first: leaving must work with no network. The server logout is best
  // effort, and not a react-query mutation, which would wait to be online.
  const signOut = () => {
    useAuthStore.getState().clear();
    queryClient.clear();
    void api.post('/auth/logout').catch(() => undefined);
  };
  return (
    <div className="hydration-splash">
      <div className="state state-error">
        <div role="alert">
          <h2 className="state-title">تعذَّر التحقق من جلستك</h2>
          <div className="state-desc">لم نُنهِ جلستك. تحقّق من اتصالك ثم أعد المحاولة.</div>
        </div>
        <div className="state-action" style={{ marginTop: 'var(--sp-3)', display: 'flex', gap: 'var(--sp-2)' }}>
          <button type="button" className="btn primary" onClick={retry}>إعادة المحاولة</button>
          <button type="button" className="btn" onClick={signOut}>تسجيل الخروج</button>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute({ allow }: { allow?: AppRole[] }) {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  const restoring = useSessionRestore();
  const needsChoice = useAuthStore(needsInstitutionChoice);

  /* R323 §A2 foreman integration: the app-root boot Splash owns the
   * pre-hydration window (a fullscreen orchestrator layer from first
   * paint) — rendering the legacy HydrationSplash here as well put a
   * SECOND logo on screen at boot, the exact overlap the
   * r323-loader-overlap e2e pin exists to catch. null is invisible
   * under the splash; the store decides the instant it rehydrates. */
  if (!isHydrated) return null;
  if (restoring) return <SessionRestoreSurface />;
  if (!user) return <Navigate to={ROUTES.auth} replace state={{ from: location }} />;
  if (allow && !allow.includes(user.role)) {
    return (
      <>
        <DeniedRoleNotice />
        <Navigate to={ROLE_HOME[user.role]} replace state={{ deniedFrom: location.pathname }} />
      </>
    );
  }
  if (needsChoice) return <Navigate to={ROUTES.auth} replace state={{ from: location, resumeInstitutionChoice: true }} />;
  return <Outlet />;
}
