import { Link } from 'react-router-dom';
import { useMyApplications, useOpenRuns } from '../../hooks/resources/applications';
import { ROUTES } from '../../lib/routes';

/** The way into self-enrolment. Renders nothing for an institution that takes no applications. */
export function OpenRunsNotice() {
  const runs = useOpenRuns();
  const mine = useMyApplications();
  if (!runs.data?.length && !mine.data?.length) return null;
  return (
    <div className="card flex items-center justify-between" style={{ gap: 'var(--sp-3)', flexWrap: 'wrap', marginBlockEnd: 'var(--sp-4)' }}>
      <strong>دورات تقبل طلبات التسجيل</strong>
      <Link to={ROUTES.studentOpenRuns} className="btn primary sm">عرض الدورات وطلباتي</Link>
    </div>
  );
}
