/**
 * r352 — the institutional workspace shell: the rail nav + masthead
 * every /institution route renders inside the platform's AppShell
 * (the global shell is untouched — this only composes content inside
 * it).
 *
 * Gating:
 *  · Sections render per the module registry (kind-relevant rows).
 *  · WRITE controls inside modules read the server's effective
 *    capability set (useMyCapabilities) — never client-side labels.
 *  · A deep-link to a kind-hidden module renders the honest
 *    explanation (ModuleHiddenState), not a silent redirect.
 */
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useMyCapabilities, useMyInstitutionProfile } from '../../hooks/institutional/queries';
import { moduleHiddenReason, visibleModules } from './modules';
import { INSTITUTION_STATUS_LABELS, SECTOR_LABELS } from '../../lib/institutional/labels';
import { EnumChip, ModuleHiddenState } from './kit';
import { Icon } from '../Icon';
import { Skeleton } from '../primitives/States';
import { ROUTES } from '../../lib/routes';

export function InstitutionWorkspaceLayout() {
  const profileQuery = useMyInstitutionProfile();
  const location = useLocation();

  const profile = profileQuery.data ?? null;
  /* r360 F4 — the capability reader for the ONE read-gated module
   * (audit): while the caps load, `undefined` keeps the pre-audit
   * nav (no flash); the filter only ever hides. */
  const capsQuery = useMyCapabilities();
  const caps = capsQuery.data ?? undefined;
  const sections = useMemo(() => visibleModules(profile, caps), [profile, caps]);
  const hiddenReason = moduleHiddenReason(location.pathname, profile);
  const railRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const rail = railRef.current;
    const current = rail?.querySelector('[aria-current="page"]');
    if (!rail || !current || rail.scrollWidth <= rail.clientWidth) return;

    // Center only when the active link is near a clipped edge. Move the
    // rail itself, so deep links and in-app navigation do not move focus
    // or scroll the surrounding page. Screen coordinates work in RTL too.
    const railBox = rail.getBoundingClientRect();
    const linkBox = current.getBoundingClientRect();
    const padding = getComputedStyle(rail);
    const left = railBox.left + (parseFloat(padding.paddingLeft) || 0);
    const right = railBox.right - (parseFloat(padding.paddingRight) || 0);
    if (linkBox.left < left || linkBox.right > right) {
      rail.scrollBy({ left: (linkBox.left + linkBox.right - left - right) / 2, behavior: 'instant' });
    }
  }, [location.pathname, sections]);

  const institution = profileQuery.data ?? null;
  const masthead = (
    <div className="inst-masthead">
      {institution ? (
        <>
          <span className="inst-masthead-kind">
            {institution.kind
              ? institution.kind.nameAr
              : 'المؤسسة التعليمية'}
          </span>
          {institution.sector && (
            <span className="inst-masthead-kind">· {SECTOR_LABELS[institution.sector]}</span>
          )}
          <EnumChip value={institution.status} labels={INSTITUTION_STATUS_LABELS} />
        </>
      ) : profileQuery.isLoading ? (
        <Skeleton width={220} height={20} />
      ) : null}
    </div>
  );

  return (
    <div className="inst-layout">
      <nav ref={railRef} className="inst-rail" aria-label="أقسام مساحة العمل المؤسسية">
        {sections.map((m) => (
          <NavLink key={m.to} to={m.to} end={m.to === ROUTES.institutionRoot}>
            <Icon icon={m.icon} size={16} />
            {m.label}
          </NavLink>
        ))}
      </nav>
      <div>
        {masthead}
        {hiddenReason ? (
          <ModuleHiddenState reason={hiddenReason} />
        ) : (
          <Outlet />
        )}
      </div>
    </div>
  );
}
