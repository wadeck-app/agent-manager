/** Pure data and CSS of the row look (types, hues, the CSS custom properties): shared by the business parsing/storage (dsl-components/logic/list/rowLook.ts) and the fork that draws it. */

/** The hues a state background can take (the theme's hue tokens, readable in light and dark), plus the theme accent. */
export const STATE_HUES = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'accent'] as const;
export type StateHue = (typeof STATE_HUES)[number];
/** A state background: a hue, or off (no background; the flag icon and the light stay). */
export type StateTint = StateHue | 'off';

/** The colors of the open row (the outline, the bar, the fill and the gradient): the old gold, the theme accent or a hue. */
export const HIGHLIGHT_COLORS = ['gold', 'accent', 'red', 'orange', 'green', 'cyan', 'blue', 'purple'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** The background of the open row: none, a flat fill, a gradient strong on the left or strong on the right. */
export const ACTIVE_BACKGROUNDS = ['none', 'fill', 'gradient', 'gradient-rtl'] as const;
export type ActiveBackground = (typeof ACTIVE_BACKGROUNDS)[number];

export interface RowLook {
  /** Background of a row that needs you. */
  needs: StateTint;
  /** Background of a flagged row. */
  flag: StateTint;
  /** Background of a row with the blue dot (finished and unseen, or marked unread). */
  unread: StateTint;
  /** The open row: its background. */
  focusBg: ActiveBackground;
  /** The open row: a bar on its left edge (combines with any background). */
  focusBar: boolean;
  /** The open row: an outline (combines with any background). */
  focusOutline: boolean;
  /** The color of the bar, the outline and the fill. */
  focusColor: HighlightColor;
  /** The color of the gradient. */
  gradientColor: HighlightColor;
  /** The name of the open row is bold (off: same weight as the others). */
  boldActive: boolean;
  /** The name of an idle agent (not open, not unread) is dimmed (off: same color as the others). */
  dimIdle: boolean;
}

// The CSS color of a state background, from the theme tokens (a pale pastel in light, a translucent hue in dark). Red and accent keep the mixes of the page before the
// settings (a mix of the readable text hue over the surface), so the default looks are unchanged.
const TINT_CSS: Record<StateHue, string> = {
  red: 'color-mix(in srgb, var(--color-hue-red-text, #b91c1c) 20%, transparent)',
  orange: 'var(--color-hue-orange-bg)',
  yellow: 'var(--color-hue-yellow-bg)',
  green: 'var(--color-hue-green-bg)',
  cyan: 'var(--color-hue-cyan-bg)',
  blue: 'var(--color-hue-blue-bg)',
  purple: 'var(--color-hue-purple-bg)',
  accent: 'color-mix(in srgb, var(--color-primary, #2563eb) 12%, transparent)',
};

// The solid color of a hue: the outline of a row that sits on the colored body of a custom group, the highlight of the open row.
const SOLID_CSS: Record<HighlightColor, string> = {
  gold: '#d4a017',
  accent: 'var(--color-primary, #2563eb)',
  red: 'var(--color-hue-red-text)',
  orange: 'var(--color-hue-orange-text)',
  green: 'var(--color-hue-green-text)',
  cyan: 'var(--color-hue-cyan-text)',
  blue: 'var(--color-hue-blue-text)',
  purple: 'var(--color-hue-purple-text)',
};

/** The solid CSS color of a state hue (swatches of the menu and the group rings). */
export function hueSolid(hue: StateHue | HighlightColor): string {
  if (hue === 'yellow') {
    return 'var(--color-hue-yellow-text)';
  }
  return SOLID_CSS[hue];
}

/** The CSS of a state background swatch of the menu (the same color the row gets). */
export function tintCss(hue: StateHue): string {
  return TINT_CSS[hue];
}

const mix = (color: string, percent: number): string => `color-mix(in srgb, ${color} ${percent}%, transparent)`;

/** The background image of the open row: the bar (a hard stop gradient, so it needs no size or position) over the fill or the gradient. */
export function activeImage(look: RowLook): string {
  const layers: string[] = [];
  if (look.focusBar) {
    const bar = hueSolid(look.focusColor);
    layers.push(`linear-gradient(90deg, ${bar} 0, ${bar} 3px, transparent 3px)`);
  }
  const color = hueSolid(look.gradientColor);
  if (look.focusBg === 'gradient') {
    layers.push(`linear-gradient(90deg, ${mix(color, 30)}, ${mix(color, 2)})`);
  } else if (look.focusBg === 'gradient-rtl') {
    layers.push(`linear-gradient(270deg, ${mix(color, 30)}, ${mix(color, 2)})`);
  } else if (look.focusBg === 'fill') {
    const fill = mix(hueSolid(look.focusColor), 24);
    layers.push(`linear-gradient(${fill}, ${fill})`);
  }
  return layers.length === 0 ? 'none' : layers.join(', ');
}

/**
 * The muted token a tinted or hovered row sets on itself (class `[--color-muted:var(--am-muted-on-tint)]`), so the ghost "Actions of" button below keeps 4.5:1.
 * Measured on build 270 (guard line, red "needs" row bg rgb(225,194,194)): 30 % toward content gave ink rgb(79,94,115) = 3.99; 50 % gives rgb(65,78,99) = 5.08.
 * Declared on the wrapper (not at `:root`): a var() inside a custom property is resolved where it is declared, so the theme of the wrapper's subtree is the one mixed.
 * It cannot be written on the row itself (`--color-muted` would reference itself).
 */
export const MUTED_ON_TINT = 'color-mix(in srgb, var(--color-muted) 50%, var(--color-content))';

/** The CSS custom properties the list reads (the classes of logic/list/herdrRow.ts point at them): set once on a wrapper of the list. */
export function rowLookVars(look: RowLook): Record<string, string> {
  const vars: Record<string, string> = {
    '--am-muted-on-tint': MUTED_ON_TINT,
    '--am-herdr-active-edge': look.focusOutline ? hueSolid(look.focusColor) : 'transparent',
    '--am-herdr-active-bg': activeImage(look),
  };
  const set = (name: string, tint: StateTint): void => {
    if (tint !== 'off') {
      vars[`--am-herdr-${name}-bg`] = TINT_CSS[tint];
      vars[`--am-herdr-${name}-ring`] = hueSolid(tint);
    }
  };
  set('needs', look.needs);
  set('flag', look.flag);
  set('unseen', look.unread);
  return vars;
}
