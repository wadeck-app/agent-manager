import { ALargeSmall, TriangleAlert } from 'lucide-react';
import { useDensityProblem } from './density.js';
import { IconButton } from '@wadeck-app/dsl-ui';
import { CHECKED_RADIO, DensityChoices } from './DensityChoices.js';
import { useState } from 'react';
import { PanelPopover } from './PanelPopover.js';

/**
 * The text size setting: an icon button and a small panel with the choices (DensityChoices; Escape closes and gives the focus back to the button).
 * The choice is kept in localStorage and applies to the whole page at once through the scope wrapper.
 */
export function DensityControl() {
  const problem = useDensityProblem();
  const [open, setOpen] = useState(false);

  const trigger = (
    <IconButton
        size="icon-sm"
        variant={open ? 'neutral' : 'ghost'}
        aria-label={problem === '' ? 'Text size' : 'Text size (a note about the saved setting)'}
        tooltip={problem === '' ? 'Text size' : `Text size: ${problem}`}
        aria-expanded={open}
        className={problem === '' ? '' : 'text-warning-text'}
        icon={problem === '' ? <ALargeSmall aria-hidden="true" className="h-4 w-4" /> : <TriangleAlert aria-hidden="true" className="h-4 w-4" />}
      />
  );

  return (
    <PanelPopover trigger={trigger} open={open} onOpenChange={setOpen} label="Text size" focusOnOpen={CHECKED_RADIO} align="end" className="w-72 p-2">
      <DensityChoices />
    </PanelPopover>
  );
}
