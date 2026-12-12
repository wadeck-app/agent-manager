/**
 * @fork
 * @upstream none
 * @lacks IconButton and ButtonAction cannot render lucide-react icon elements; we need CheckCheck and ListX from lucide to show select/unselect state
 * @considered ButtonAction, IconButton
 */
import React from 'react';
import { CheckCheck, ListX } from 'lucide-react';
import { IconButton, ButtonAction } from '@wadeck-app/dsl-ui';

interface SelectAllIconProps {
  all: boolean;
  onClick: () => void;
  iconOnly?: boolean;
  ids: readonly string[];
}

export function SelectAllIcon({ all, onClick, iconOnly = false, ids }: SelectAllIconProps) {
  const name = all ? 'Select none' : 'Select all';
  const icon = all ? (
    <ListX aria-hidden="true" style={{ width: '14px', height: '14px' }} />
  ) : (
    <CheckCheck aria-hidden="true" style={{ width: '14px', height: '14px' }} />
  );
  const tooltip = all
    ? `Unselect the ${ids.length} listed sessions`
    : `Select the ${ids.length} listed sessions`;

  if (iconOnly) {
    return (
      <IconButton
        size="icon-xs"
        variant="secondary"
        aria-label={name}
        onClick={onClick}
        icon={icon}
        tooltip={tooltip}
      />
    );
  }

  return (
    <ButtonAction
      variant="secondary"
      size="xs"
      icon={icon}
      label={name}
      onClick={onClick}
      ariaLabel={name}
    />
  );
}
