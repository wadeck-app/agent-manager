import { useDensityProblem } from './density.js';
import { CHECKED_RADIO, DensityChoices } from './DensityChoices.js';
import { useState } from 'react';
import { PanelPopover } from './PanelPopover.js';
import { DensityControlTrigger } from '@/dsl-forks/DensityControlTrigger.js';

/**
 * The text size setting: an icon button and a small panel with the choices (DensityChoices; Escape closes and gives the focus back to the button).
 * The choice is kept in localStorage and applies to the whole page at once (variables on the document element, ui/useDensityVars.ts).
 */
export function DensityControl() {
  const problem = useDensityProblem();
  const [open, setOpen] = useState(false);

  return (
    <PanelPopover trigger={<DensityControlTrigger problem={problem} open={open} onClick={() => setOpen(true)} />} open={open} onOpenChange={setOpen} label="Text size" focusOnOpen={CHECKED_RADIO} align="end" width="sm" padded="sm">
      <DensityChoices />
    </PanelPopover>
  );
}
