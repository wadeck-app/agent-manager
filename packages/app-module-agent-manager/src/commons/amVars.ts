import type { Density } from './densityScale.js';

/** The family of the session log (JetBrains Mono, requested 2026-11-26): the `.am-log-font` rule of styles/agents.css reads it. The page itself follows the dsl-ui theme font. */
export const LOG_FONT_FAMILY = "'AM JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/** The density the popover starts from (the one `auto` picks below 1700 px, and the first render). */
export const DEFAULT_DENSITY: Density = 'm';

/** The custom properties that never change at runtime: the log family. The row tints and the muted-on-tint mix are NOT here: they read theme tokens, so they are declared on the wrapper of the rows (commons/rowLookVars.ts). Written once at `:root` by the stylesheet (build/build-css.ts). */
export function staticVariables(): Record<string, string> {
  return { '--am-log-font': LOG_FONT_FAMILY };
}

/** The custom properties of one density: none since step 3 of the density removal (the sizes are constants); kept until ui/useDensityVars.ts goes (step 4). */
export function densityVariables(_density: Density): Record<string, string> {
  return {};
}

/** The `:root` block of the stylesheet: the static variables, so a portal, the shell header and a page that has not mounted yet read a value. */
export function rootDefaultsCss(): string {
  const declarations = Object.entries(staticVariables()).map(([name, value]) => `  ${name}: ${value};`);
  return `:root {\n${declarations.join('\n')}\n}\n`;
}
