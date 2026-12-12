import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { PAGE_FONT_FAMILY, scopeVariables } from '../commons/scopeVars.js';
import type { Density } from '../commons/densityScale.js';

/**
 * @fork
 * @upstream ThemeScope
 * @lacks a scoped wrapper element that applies CSS class cascading for theme utilities and the density, tints and font as inline custom properties from TypeScript tables
 * @considered VerticalStack but does not support CSS class scoping or data-attribute styling needed for Tailwind scope
 */

const SCOPE_CLASS = 'agents-scope';

export function ScopeFork({
  children,
  density,
}: {
  children: ReactNode;
  density: Density;
}) {
  const style = useMemo(() => ({ display: 'contents', fontFamily: PAGE_FONT_FAMILY, ...scopeVariables(density) }) as CSSProperties, [density]);
  return (
    <div className={SCOPE_CLASS} data-density={density} style={style}>
      {children}
    </div>
  );
}
