import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { PAGE_FONT_FAMILY, scopeVariables } from '../commons/scopeVars.js';
import type { Density } from '../commons/densityScale.js';

/**
 * @fork
 * @upstream none
 * @lacks a wrapper element with the class `agents-scope` and a data-density attribute that carries the density, tints and font as inline custom properties from TypeScript tables; ThemeScope sets theme tokens only and VerticalStack takes no class
 * @considered ThemeScope, VerticalStack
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
