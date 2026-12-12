/**
 * @fork
 * @upstream RadioCard
 * @lacks 'a card container for each radio: styled border, hover, and selected state using theme tokens (the dsl-ui Radio has no card wrapper)'
 * @considered Radio, RadioGroup
 */

import type { InputHTMLAttributes } from 'react';
import { Icon, HorizontalStack, Text } from '@wadeck-app/dsl-ui';

export interface StyledRadioCardForkProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  icon: string;
  label: string;
}

/** Card wrapper with styled border, hover, and selected state. Radio and icon+label inside. */
export function StyledRadioCardFork({ icon, label, checked, ...rest }: StyledRadioCardForkProps) {
  return (
    <label
      data-radio-card=""
      className={`flex w-full cursor-pointer items-center gap-2 rounded border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary transition-colors ${checked === true ? 'border-primary-solid bg-primary-light' : 'border-border hover:bg-muted-bg'}`}
    >
      <input type="radio" checked={checked} className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0" {...rest} />
      <span className="relative inline-flex h-4 w-4 shrink-0">
        <span
          data-styled-radio=""
          aria-hidden="true"
          className={`pointer-events-none inline-flex h-4 w-4 items-center justify-center rounded-full border transition-colors peer-hover:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-1 ${checked === true ? 'border-primary-solid bg-primary-solid' : 'border-muted-tint bg-surface'}`}
        >
          {checked === true ? <span className="h-1.5 w-1.5 rounded-full bg-surface" /> : null}
        </span>
      </span>
      <HorizontalStack gap="gap-1.5" align="items-center">
        <Icon name={icon} size="sm" />
        <Text text={label} size="sm" weight="medium" />
      </HorizontalStack>
    </label>
  );
}
