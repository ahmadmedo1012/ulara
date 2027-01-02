import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useTenantWords } from '../../hooks/useTenantWords';
import { ROLE_HOME } from '../../lib/roleHome';
import { useAuthStore } from '../../stores/auth.store';

/** University-only screens have no page at a training provider: send the caller home. */
export function HideFromProviders({ children }: { children: ReactNode }) {
  const { provider } = useTenantWords();
  const role = useAuthStore((s) => s.user?.role);
  return provider && role ? <Navigate to={ROLE_HOME[role]} replace /> : children;
}
