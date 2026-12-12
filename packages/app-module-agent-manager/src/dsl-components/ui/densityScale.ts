import { AUTO_L_FROM_PX, AUTO_ML_FROM_PX } from './density.js';
import { DENSITY_SCALE, type Density } from '../../commons/densityScale.js';

/** The hint of a density in the popover: the same three facts for each. */
export function densityHint(density: Density): string {
  const scale = DENSITY_SCALE[density];
  // Not the row height: the rows of the lists keep their own height at every size, so the hint only promises what the size changes (text, icons, buttons).
  return `${scale.fsSm} px text, ${scale.icon} px icons, ${scale.hit} px buttons`;
}

/** The hint of the `auto` choice: what it does, with the thresholds of density.ts. */
export function autoHint(): string {
  return `Follows the window: Medium plus from ${AUTO_ML_FROM_PX} px wide, Large from ${AUTO_L_FROM_PX} px`;
}
