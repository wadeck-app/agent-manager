/**
 * @fork
 * @upstream ChipButton
 * @lacks 'ChipButton that supports null/"gray" options without native elements, and renders all swatches in a consistent pattern'
 * @considered ChipButton
 */

import type { ReactNode } from 'react';

export interface GroupSwatchesOption {
  value: string | null;
  label: string;
  classNames: string;
}

export interface GroupSwatchesForkProps {
  options: GroupSwatchesOption[];
  value: string | null;
  onPick: (value: string | null) => void;
}

/** Native swatch buttons for color/group selection including null and gray options. */
export function GroupSwatchesFork({ options, value, onPick }: GroupSwatchesForkProps) {
  return (
    <>
      {options.map((option) => (
        <button
          key={option.value ?? 'none'}
          type="button"
          onClick={() => onPick(option.value)}
          className={`inline-flex h-6 w-6 items-center justify-center rounded border ${
            value === option.value ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-muted-bg'
          }`}
          aria-label={option.label}
        >
          <span aria-hidden="true" className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full ${option.classNames}`} />
        </button>
      ))}
    </>
  );
}
