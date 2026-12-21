import type { AppRole } from '../../stores/auth.store';
import type { OnboardingFrame } from '../../stores/onboarding.store';

/* Four original, decorative diagrams. They explain the visible copy, never
 * represent the user's real calendar, results, alerts or institutional data. */
export function TourArtwork({ frame, role, caption }: { frame: OnboardingFrame; role: AppRole; caption: string }) {
  return (
    <figure className="onboarding-tour-art" aria-hidden="true" data-tour-art={frame + 1}>
      <svg viewBox="0 0 320 172" focusable="false" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {frame === 0 && <Workspace />}
        {frame === 1 && <Schedule />}
        {frame === 2 && <FollowUp />}
        {frame === 3 && <RoleDesk role={role} />}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Workspace() {
  return <g data-art-scene="workspace">
    <path className="tour-ink" d="M160 37V20h95v32m-95-15V20H65v32m95 82v17H65v-28m95 11v17h95v-28" />
    <path className="tour-line" d="M25 86h74m122 0h74M160 5v162M38 12h20m-10-10v20m224-10h20m-10-10v20" />
    <rect className="tour-panel" x="27" y="52" width="76" height="69" rx="9" />
    <rect className="tour-panel" x="217" y="52" width="76" height="69" rx="9" />
    <path className="tour-ink" d="M46 77l19-11 19 11H46Zm2 25h34m-29-20v14m12-14v14m12-14v14M237 72h36v28h-36zm0 8h36m-30 7h10m-10 6h15" />
    <rect className="tour-accent" x="116" y="43" width="88" height="88" rx="15" />
    <path className="tour-accent-ink" d="M138 75h44v29h-44zm0 8h44m-34 7h9m-9 6h19m5-22v-7m-3.5 3.5h7" />
    <circle className="tour-signal" cx="65" cy="151" r="3" /><circle className="tour-signal" cx="255" cy="151" r="3" />
  </g>;
}

function Schedule() {
  return <g data-art-scene="schedule">
    <rect className="tour-panel" x="75" y="15" width="205" height="140" rx="12" />
    <path className="tour-line" d="M106 16v139m60-108v104m57-104v104M75 46h205M106 77h174m-174 34h174" />
    <path className="tour-ink" d="M114 27h41m65 0h36M87 60h9m-9 33h9m-9 33h9" />
    <rect className="tour-outline" x="114" y="53" width="44" height="18" rx="4" />
    <rect className="tour-outline" x="231" y="118" width="40" height="19" rx="4" />
    <rect className="tour-accent" x="174" y="84" width="42" height="20" rx="4" />
    <path className="tour-accent-ink" d="m188 94 5 4 9-9" />
    <path className="tour-ink" d="M52 86h15v8h107" />
    <circle className="tour-panel" cx="39" cy="86" r="22" />
    <path className="tour-ink" d="M39 76v11l7 5" /><circle className="tour-signal" cx="39" cy="86" r="2" />
    <path className="tour-line" d="M27 26h18m-9-9v18m259 101h18m-9-9v18" />
  </g>;
}

function FollowUp() {
  return <g data-art-scene="follow-up">
    <path className="tour-line" d="M46 146h230M35 42h250M47 152v-12m113 12v-12m113 12v-12" />
    <path className="tour-ink" d="M96 87h33m-8-6 8 6-8 6m70-6h33m-8-6 8 6-8 6" />
    <rect className="tour-accent" x="28" y="58" width="62" height="60" rx="12" />
    <rect className="tour-panel" x="129" y="58" width="62" height="60" rx="12" />
    <rect className="tour-panel" x="230" y="58" width="62" height="60" rx="12" />
    <path className="tour-accent-ink" d="M49 75h19v26H49zm5 8h9m-9 7h9m-9 7h6" />
    <path className="tour-ink" d="M148 80h24m-24 8h24m-24 8h16m83-22h27v26h-27zm5 12 5 5 11-12" />
    <circle className="tour-signal" cx="59" cy="42" r="4" /><circle className="tour-outline" cx="160" cy="42" r="4" /><circle className="tour-outline" cx="261" cy="42" r="4" />
  </g>;
}

function RoleDesk({ role }: { role: AppRole }) {
  return <g data-art-scene="role" data-art-role={role} data-illustration="onboarding-role-intro">
    <rect className="tour-panel" x="34" y="18" width="252" height="134" rx="12" />
    <path className="tour-line" d="M34 45h252m-92 0v107M19 134h9m-4.5-4.5v9m267-109h11m-5.5-5.5v11" />
    <circle className="tour-signal" cx="266" cy="32" r="3" /><path className="tour-ink" d="M52 32h37" />
    <rect className="tour-accent" x="58" y="59" width="107" height="73" rx="9" />
    {role === 'STUDENT' && <path className="tour-accent-ink" data-art-motif="open-book" d="M111 109V85m0 0c-8-8-17-9-27-7v24c10-2 19-1 27 7 8-8 17-9 27-7V78c-10-2-19-1-27 7Z" />}
    {role === 'TEACHER' && <path className="tour-accent-ink" data-art-motif="teaching-board" d="M87 77h48v24H87zm24 24v9m-8 0h16m-24-22 7-5 7 3 8-4" />}
    {role === 'ADMIN' && <path className="tour-accent-ink" data-art-motif="institution-tree" d="M105 73h12v10h-12zm6 10v9m-18 0h36m-36 0v7m18-7v7m18-7v7m-41 0h10v10H88zm18 0h10v10h-10zm18 0h10v10h-10z" />}
    {role === 'QUALITY' && <path className="tour-accent-ink" data-art-motif="quality-review" d="M91 79h40v30H91zm6 8 3 3 5-6m-8 14 3 3 5-6m5-8h13m-13 11h13" />}
    {role === 'OWNER' && <path className="tour-accent-ink" data-art-motif="service-monitor" d="M86 78h50v28H86zm5 16h9l5-7 8 13 6-9h11m-24 15v5h10v-5" />}
    <path className="tour-ink" d="M208 72h50m-50 18h39m-39 18h46m-46 18h32" />
  </g>;
}
