import type { ReactNode } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

type PageTransitionProps = {
  children: ReactNode;
  /** Override the default transition class. Rare. */
  className?: string;
};

/** The pathname-keyed content owns one CSS entry, even when its lazy child
 * resolves later. The outer wrapper and scroll container stay mounted. */
export function PageTransition({ children, className }: PageTransitionProps): JSX.Element {
  const location = useLocation();
  const action = useNavigationType();

  return (
    <div
      className={`page-transition${className ? ` ${className}` : ''}`}
      data-route-key={location.key}
      data-route-action={action}
    >
      <div className="page-transition-inner" key={location.pathname}>
        {children}
      </div>
    </div>
  );
}
