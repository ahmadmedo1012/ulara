import { env } from '../env.js';

/**
 * The address to put in a link that signs someone in. The configured
 * APP_ORIGIN wins. A request's Origin is used only if it is on the CORS
 * allow-list, since any caller can set that header. Null in production when
 * neither applies.
 */
export function publicOrigin(requestOrigin: string | undefined): string | null {
  if (env.APP_ORIGIN) return env.APP_ORIGIN.replace(/\/+$/, '');
  if (requestOrigin && env.corsOrigins.includes(requestOrigin)) return requestOrigin;
  return env.NODE_ENV === 'production' ? null : 'http://localhost:5173';
}
