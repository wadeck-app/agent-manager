import { DENSITY_SCALE, SCALE_VARIABLES, scaleCss, type Density, type DensityScale } from './densityScale.js';

/** The family of the session log (JetBrains Mono, requested 2026-11-26): the `.am-log-font` rule of styles/agents.css reads it. The page itself follows the dsl-ui theme font. */
export const LOG_FONT_FAMILY = "'AM JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/** The density the `:root` defaults are written for (the one `auto` picks below 1700 px, and the first render). */
export const DEFAULT_DENSITY: Density = 'm';

/** The custom properties that never change at runtime: the log family. The row tints and the muted-on-tint mix are NOT here: they read theme tokens, so they are declared on the wrapper of the rows (commons/rowLookVars.ts). Written once at `:root` by the stylesheet (build/build-css.ts). */
export function staticVariables(): Record<string, string> {
  return { '--am-log-font': LOG_FONT_FAMILY };
}

/** The custom properties of one density: the page scale. The stylesheet holds the default density at `:root`, ui/useDensityVars.ts sets the chosen one on the document element. */
export function densityVariables(density: Density): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const key of Object.keys(SCALE_VARIABLES) as (keyof DensityScale)[]) {
    vars[SCALE_VARIABLES[key]] = scaleCss(DENSITY_SCALE[density][key]);
  }
  return vars;
}

/** The `:root` block of the stylesheet: the static variables and the default density, so a portal, the shell header and a page that has not mounted yet read a value. */
export function rootDefaultsCss(): string {
  const declarations = Object.entries({ ...staticVariables(), ...densityVariables(DEFAULT_DENSITY) }).map(([name, value]) => `  ${name}: ${value};`);
  return `:root {\n${declarations.join('\n')}\n}\n`;
}
