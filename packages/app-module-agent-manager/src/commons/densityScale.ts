/**
 * The choices of the density popover. Since step 3 of the density removal (2026-12-20) the page no longer reads the sizes below: its row, icon, aside and hit sizes are constants
 * (tailwind.config.ts) and its text follows the shell. Deleted with the popover (step 4). `ml` ("Medium plus") sits between M and L.
 */
export type Density = 's' | 'm' | 'ml' | 'l';

/** What one density sets, in pixels (only the fields the popover hints quote are read). */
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
  aside: number;
}

/** The table of the sizes per density the popover hints are written from (ui/densityScale.ts). */
export const DENSITY_SCALE: Record<Density, DensityScale> = {
  // @formatter:off
  s:  { fsXs: 12, lhXs: 16, fsSm: 14, lhSm: 20, fsBase: 16, lhBase: 24, icon: 18, iconSm: 14, dot: 8,  hit: 32, row: 44, aside: 300 },
  m:  { fsXs: 13, lhXs: 18, fsSm: 15, lhSm: 22, fsBase: 16, lhBase: 24, icon: 20, iconSm: 16, dot: 10, hit: 36, row: 52, aside: 340 },
  ml: { fsXs: 13, lhXs: 19, fsSm: 16, lhSm: 23, fsBase: 17, lhBase: 25, icon: 22, iconSm: 17, dot: 11, hit: 38, row: 56, aside: 400 },
  l:  { fsXs: 14, lhXs: 20, fsSm: 17, lhSm: 25, fsBase: 18, lhBase: 27, icon: 24, iconSm: 18, dot: 12, hit: 40, row: 60, aside: 460 },
  // @formatter:on
};
