import type { ReactNode } from 'react';

/**
 * @fork
 * @upstream ThemeScope
 * @lacks a scoped wrapper element that applies CSS class cascading for theme utilities and density setting via data attribute
 * @considered VerticalStack but does not support CSS class scoping or data-attribute styling needed for Tailwind scope
 */

const SCOPE_CLASS = 'agents-scope';

export function ScopeFork({
  children,
  density,
}: {
  children: ReactNode;
  density: string;
}) {
  return (
    <div className={SCOPE_CLASS} data-density={density}>
      {children}
    </div>
  );
}
