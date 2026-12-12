/**
 * @fork
 * @upstream none
 * @lacks a radio whose ring and dot use theme tokens over an opacity-0 native input, because the native input draws an olive ring in the dark theme
 * @considered Radio
 */

import type { InputHTMLAttributes } from 'react';

export type StyledRadioForkProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/** Native radio with styled ring and dot using theme tokens (border-muted-tint unchecked, primary-solid checked). */
export function StyledRadioFork({ className = '', checked, ...rest }: StyledRadioForkProps) {
  return (
    <span className={`relative inline-flex h-4 w-4 shrink-0 ${className}`}>
      <input type="radio" checked={checked} className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0" {...rest} />
      <span
        data-styled-radio=""
        aria-hidden="true"
        className={`pointer-events-none inline-flex h-4 w-4 items-center justify-center rounded-full border transition-colors peer-hover:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-1 ${checked === true ? 'border-primary-solid bg-primary-solid' : 'border-muted-tint bg-surface'}`}
      >
        {checked === true ? <span className="h-1.5 w-1.5 rounded-full bg-surface" /> : null}
      </span>
    </span>
  );
}
