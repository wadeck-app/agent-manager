import { useLayoutEffect } from 'react';
import { densityVariables } from '@/commons/amVars.js';
import type { Density } from '@/commons/densityScale.js';
import { useDensity } from './density.js';

/** How many mounted pages hold the variables: the last one to leave removes them (the stylesheet default is back). */
let holders = 0;
/** The names set by the last apply, so a cleanup removes exactly them. */
let applied: string[] = [];

function apply(density: Density): void {
  const style = document.documentElement.style;
  const vars = densityVariables(density);
  for (const [name, value] of Object.entries(vars)) {
    style.setProperty(name, value);
  }
  applied = Object.keys(vars);
}

function clear(): void {
  for (const name of applied) {
    document.documentElement.style.removeProperty(name);
  }
  applied = [];
}

/**
 * Sets the type and icon scale of the chosen density (`--am-*` custom properties) on the document element while a page of the module is mounted.
 * The dialogs, popovers and the shell header row that our components render are portaled outside the page root, so only the root reaches them;
 * nothing else of the document is touched. The `:root` rule of the stylesheet holds the default density for any moment no page is mounted.
 */
export function useDensityVars(): void {
  const density = useDensity();
  useLayoutEffect(() => {
    holders += 1;
    return () => {
      holders -= 1;
      if (holders === 0) {
        clear();
      }
    };
  }, []);
  useLayoutEffect(() => {
    apply(density);
  }, [density]);
}
