/**
 * The scale the page is drawn with: one set of `--am-*` variables per value, set on the document element (ui/useDensityVars.ts, from amVars.ts; the stylesheet holds the default at `:root`). `ml` ("Medium plus") sits between
 * M and L: the jump from 15 to 17 px text is too big for a window that is a little too wide for M and not wide enough for L.
 */
export type Density = 's' | 'm' | 'ml' | 'l';

/** What one density sets, in pixels. */
export interface DensityScale {
  fsXs: number;
  lhXs: number;
  fsSm: number;
  lhSm: number;
  fsBase: number;
  lhBase: number;
  icon: number;
  iconSm: number;
  dot: number;
  hit: number;
  row: number;
  /** Width of the sub-agent panel (it grows with the text). */
  aside: number;
}

/**
 * The one table of the sizes per density. The popover hints (text, icons, buttons) are written from it (DensityControl), the `--am-*` variables are set from it, and a test
 * (build/rootCss.test.ts) checks it, so the words the user reads and the sizes the page uses cannot drift apart.
 */
export const DENSITY_SCALE: Record<Density, DensityScale> = {
  // @formatter:off
  s:  { fsXs: 12, lhXs: 16, fsSm: 14, lhSm: 20, fsBase: 16, lhBase: 24, icon: 18, iconSm: 14, dot: 8,  hit: 32, row: 44, aside: 300 },
  m:  { fsXs: 13, lhXs: 18, fsSm: 15, lhSm: 22, fsBase: 16, lhBase: 24, icon: 20, iconSm: 16, dot: 10, hit: 36, row: 52, aside: 340 },
  ml: { fsXs: 13, lhXs: 19, fsSm: 16, lhSm: 23, fsBase: 17, lhBase: 25, icon: 22, iconSm: 17, dot: 11, hit: 38, row: 56, aside: 400 },
  l:  { fsXs: 14, lhXs: 20, fsSm: 17, lhSm: 25, fsBase: 18, lhBase: 27, icon: 24, iconSm: 18, dot: 12, hit: 40, row: 60, aside: 460 },
  // @formatter:on
};

/** The CSS variable of each field of the table. */
export const SCALE_VARIABLES: Record<keyof DensityScale, string> = {
  fsXs: '--am-fs-xs',
  lhXs: '--am-lh-xs',
  fsSm: '--am-fs-sm',
  lhSm: '--am-lh-sm',
  fsBase: '--am-fs-base',
  lhBase: '--am-lh-base',
  icon: '--am-icon',
  iconSm: '--am-icon-sm',
  dot: '--am-dot',
  hit: '--am-hit',
  row: '--am-row',
  aside: '--am-aside',
};

/** The value of a scale entry as CSS (pixels). */
export function scaleCss(value: number): string {
  return `${value}px`;
}
