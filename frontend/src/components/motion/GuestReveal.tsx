import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

type GuestRevealProps = {
  children: ReactNode;
};

/**
 * Guest routes replay the bottom-edge reveal on pathname changes. Start it
 * when the destination mounts: there is no painted exit cover to wait for.
 * CSS owns the hairline and the no-motion equivalent.
 */
export function GuestReveal({ children }: GuestRevealProps): JSX.Element {
  const location = useLocation();

  return (
    <div className="guest-reveal" data-route-key={location.key}>
      <div className="guest-reveal-inner" key={location.pathname}>
        {children}
      </div>
    </div>
  );
}
