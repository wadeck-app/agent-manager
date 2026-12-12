import type { InputHTMLAttributes } from 'react';
import { StyledRadioFork, type StyledRadioForkProps } from '../../dsl-forks/StyledRadioFork.js';

export type StyledRadioProps = StyledRadioForkProps;

/**
 * The one radio of the module: the base dsl-ui Radio is a native input, which the module's own stylesheet does not restyle (its `border-border` has no border
 * width to color, so the browser draws its own ring: olive in the dark theme). This one draws the ring and the dot with the tokens of the base Radio and of the
 * StyledCheckbox (`border-muted-tint` unchecked, `primary-solid` checked, the primary focus ring), and keeps the native input on top (invisible) for the click,
 * the arrows, the label and the screen readers.
 */
export function StyledRadio(props: StyledRadioProps) {
  return <StyledRadioFork {...props} />;
}
