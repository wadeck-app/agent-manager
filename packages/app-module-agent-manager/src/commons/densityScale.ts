/**
 * The scale the page is drawn with: one set of `--am-*` variables per value, set on the document element (ui/useDensityVars.ts, from amVars.ts; the stylesheet holds the default at `:root`). `ml` ("Medium plus") sits between
 * M and L: the jump from 15 to 17 px text is too big for a window that is a little too wide for M and not wide enough for L.
 */
export type Density = 's' | 'm' | 'ml' | 'l';

/** What one density sets, in pixels (`lhLog` is a unitless line height factor). */
export interface DensityScale {
  fsXs: number;
  lhXs: number;
  fsSm: number;
  lhSm: number;
  fsBase: number;
  lhBase: number;
  fsMono: number;
  lhMono: number;
  lhLog: number;
  icon: number;
  iconSm: number;
  dot: number;
  hit: number;
  row: number;
  /** Width of the sub-agent panel (it grows with the text) and the widest column of log rows. */
  aside: number;
  logMax: number;
}

/**
 * The one table of the sizes per density. The popover hints (text, icons, buttons) are written from it (DensityControl), the `--am-*` variables are set from it, and a test
 * (build/rootCss.test.ts) checks it, so the words the user reads and the sizes the page uses cannot drift apart.
 */
export const DENSITY_SCALE: Record<Density, DensityScale> = {
  // @formatter:off
  s:  { fsXs: 12, lhXs: 16, fsSm: 14, lhSm: 20, fsBase: 16, lhBase: 24, fsMono: 13, lhMono: 19, lhLog: 1.5,  icon: 18, iconSm: 14, dot: 8,  hit: 32, row: 44, aside: 300, logMax: 1100 },
  m:  { fsXs: 13, lhXs: 18, fsSm: 15, lhSm: 22, fsBase: 16, lhBase: 24, fsMono: 14, lhMono: 21, lhLog: 1.55, icon: 20, iconSm: 16, dot: 10, hit: 36, row: 52, aside: 340, logMax: 1152 },
  ml: { fsXs: 13, lhXs: 19, fsSm: 16, lhSm: 23, fsBase: 17, lhBase: 25, fsMono: 15, lhMono: 22, lhLog: 1.55, icon: 22, iconSm: 17, dot: 11, hit: 38, row: 56, aside: 400, logMax: 1260 },
  l:  { fsXs: 14, lhXs: 20, fsSm: 17, lhSm: 25, fsBase: 18, lhBase: 27, fsMono: 16, lhMono: 24, lhLog: 1.6,  icon: 24, iconSm: 18, dot: 12, hit: 40, row: 60, aside: 460, logMax: 1400 },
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
  fsMono: '--am-fs-mono',
  lhMono: '--am-lh-mono',
  lhLog: '--am-lh-log',
  icon: '--am-icon',
  iconSm: '--am-icon-sm',
  dot: '--am-dot',
  hit: '--am-hit',
  row: '--am-row',
  aside: '--am-aside',
  logMax: '--am-log-max',
};

/** The type steps of the session log (the scroller `am-log-font`): the log text is wider than Geist (a monospace cell is 0.6 em), so each step sits one below the page scale of the same density. */
export interface LogScale {
  fsXs: number;
  lhXs: number;
  fsSm: number;
  lhSm: number;
  fsMono: number;
  lhMono: number;
  lhLog: number;
}

export const LOG_SCALE: Record<Density, LogScale> = {
  // @formatter:off
  s:  { fsXs: 12, lhXs: 17, fsSm: 12, lhSm: 19, fsMono: 12, lhMono: 18, lhLog: 1.6 },
  m:  { fsXs: 12, lhXs: 18, fsSm: 13, lhSm: 21, fsMono: 13, lhMono: 20, lhLog: 1.6 },
  ml: { fsXs: 12, lhXs: 18, fsSm: 14, lhSm: 22, fsMono: 14, lhMono: 21, lhLog: 1.6 },
  l:  { fsXs: 13, lhXs: 19, fsSm: 15, lhSm: 24, fsMono: 15, lhMono: 23, lhLog: 1.6 },
  // @formatter:on
};

/** The `:root` variable that carries each log step (the scroller re-points the page variable at it, see LOG_REPOINT). */
export const LOG_VARIABLES: Record<keyof LogScale, string> = {
  fsXs: '--am-log-fs-xs',
  lhXs: '--am-log-lh-xs',
  fsSm: '--am-log-fs-sm',
  lhSm: '--am-log-lh-sm',
  fsMono: '--am-log-fs-mono',
  lhMono: '--am-log-lh-mono',
  lhLog: '--am-log-lh-log',
};

/** Under the log scroller each page variable reads its log counterpart: `--am-fs-xs: var(--am-log-fs-xs)`... A custom property cannot be set per descendant class from the root, so the scroller does it inline. */
export const LOG_REPOINT: Record<string, string> = Object.fromEntries(
  (Object.keys(LOG_VARIABLES) as (keyof LogScale)[]).map((key) => [SCALE_VARIABLES[key], `var(${LOG_VARIABLES[key]})`]),
);

/** The value of a scale entry as CSS: pixels, except the unitless line height factor of the log. */
export function scaleCss(key: string, value: number): string {
  return key === 'lhLog' ? String(value) : `${value}px`;
}
