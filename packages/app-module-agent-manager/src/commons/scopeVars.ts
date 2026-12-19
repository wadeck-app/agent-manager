import { DENSITY_SCALE, LOG_SCALE, LOG_VARIABLES, SCALE_VARIABLES, scaleCss, type Density, type DensityScale, type LogScale } from './densityScale.js';

/** The font of the page: Geist (the Herdr panel font, settled 2026-11-25), then the fallback stack. The faces are in styles/agents.css (@font-face cannot be inline). */
export const PAGE_FONT_FAMILY = "'AM Geist', ui-sans-serif, system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** The family of the session log (JetBrains Mono, requested 2026-11-26): the `.am-log-font` rule of styles/agents.css reads it. */
export const LOG_FONT_FAMILY = "'AM JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/**
 * The defaults of the row colours (the user's own look overrides them on a wrapper below, commons/rowLookVars.ts): the tint of a row that needs you and of one that finished unseen,
 * the flagged row (hue-orange token) and the open row (gold outline, gradient 30 % fading to 2 %).
 */
const ROW_TINTS: Record<string, string> = {
  '--am-herdr-needs-bg': 'color-mix(in srgb, var(--color-hue-red-text, #b91c1c) 20%, transparent)',
  '--am-herdr-unseen-bg': 'color-mix(in srgb, var(--color-primary, #2563eb) 12%, transparent)',
  '--am-herdr-flag-bg': 'var(--color-hue-orange-bg)',
  '--am-herdr-needs-ring': 'var(--color-hue-red-text)',
  '--am-herdr-flag-ring': 'var(--color-hue-orange-text)',
  '--am-herdr-unseen-ring': 'var(--color-primary)',
  '--am-herdr-active-edge': '#d4a017',
  '--am-herdr-active-bg': 'linear-gradient(90deg, rgb(212 160 23 / 0.30), rgb(212 160 23 / 0.02))',
};

/** Muted text ON a tinted surface (a chip on bg-muted-bg, a selected row): the plain muted token is under 4.5:1 there, so a mix toward content (class `text-muted-tint`). */
const MUTED_TINT = 'color-mix(in srgb, var(--color-muted) 78%, var(--color-content))';

/**
 * The muted token a tinted or hovered row sets on itself (class `[--color-muted:var(--am-muted-on-tint)]`), so the ghost "Actions of" button below keeps 4.5:1.
 * Measured on build 270 (guard line, red "needs" row bg rgb(225,194,194)): 30 % toward content gave ink rgb(79,94,115) = 3.99; 50 % gives rgb(65,78,99) = 5.08.
 */
const MUTED_ON_TINT = 'color-mix(in srgb, var(--color-muted) 50%, var(--color-content))';

/** Every custom property the scope wrapper sets for a density: the page scale, the log steps, the row tints, the muted tints and the log family. */
export function scopeVariables(density: Density): Record<string, string> {
  const vars: Record<string, string> = { ...ROW_TINTS, '--am-muted-tint': MUTED_TINT, '--am-muted-on-tint': MUTED_ON_TINT, '--am-log-font': LOG_FONT_FAMILY };
  for (const key of Object.keys(SCALE_VARIABLES) as (keyof DensityScale)[]) {
    vars[SCALE_VARIABLES[key]] = scaleCss(key, DENSITY_SCALE[density][key]);
  }
  for (const key of Object.keys(LOG_VARIABLES) as (keyof LogScale)[]) {
    vars[LOG_VARIABLES[key]] = scaleCss(key, LOG_SCALE[density][key]);
  }
  return vars;
}
