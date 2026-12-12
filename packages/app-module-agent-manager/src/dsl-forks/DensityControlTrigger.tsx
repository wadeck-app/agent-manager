/**
 * @fork
 * @upstream IconButton (with dynamic warning tint)
 * @lacks a way to conditionally render different icons from dsl-ui Icon names, and no native element styling is allowed in business code (the warning text color and optional warning icon)
 * @considered IconButton, Icon
 */

import { IconButton } from '@wadeck-app/dsl-ui';
import { ALargeSmall, TriangleAlert } from 'lucide-react';

export interface DensityControlTriggerProps {
  problem: string;
  open: boolean;
  onClick: () => void;
}

export function DensityControlTrigger({ problem, open, onClick }: DensityControlTriggerProps) {
  return (
    <IconButton
      size="icon-xs"
      variant={open ? 'neutral' : 'ghost'}
      aria-label={problem === '' ? 'Text size' : 'Text size (a note about the saved setting)'}
      tooltip={problem === '' ? 'Text size' : `Text size: ${problem}`}
      aria-expanded={open}
      icon={
        problem === '' ? (
          <ALargeSmall aria-hidden="true" className="h-4 w-4" />
        ) : (
          <TriangleAlert aria-hidden="true" className="h-4 w-4 text-warning-text" />
        )
      }
      onClick={onClick}
    />
  );
}
