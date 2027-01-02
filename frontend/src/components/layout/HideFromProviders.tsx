import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useTenantWords } from '../../hooks/useTenantWords';
import { ROUTES } from '../../lib/routes';

/** University gamification has no page at a training provider: send the learner home. */
export function HideFromProviders({ children }: { children: ReactNode }) {
  return useTenantWords().provider ? <Navigate to={ROUTES.studentDashboard} replace /> : children;
}
