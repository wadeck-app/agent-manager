/**
 * @fork
 * @upstream SquareThumbButton
 * @lacks a button that is a 64 px square holding a picture, with a tooltip and a name (IconButton stops at a 36 px square and gives its icon the size of an icon)
 * @considered IconButton, ListRow, ImageGallery
 */
import type { ReactNode } from 'react';
import { IconButton } from '@wadeck-app/dsl-ui';

const THUMB_BUTTON = '!h-16 !w-16 !p-0 overflow-hidden';

export interface ThumbButtonProps {
  /** The picture. */
  children: ReactNode;
  /** What the button does, for a screen reader ("Enlarge Image 1 of 3"). */
  label: string;
  /** What a hover says (the source file of the image, or its name). */
  tooltip: string;
  onClick: () => void;
}

/** A picture that opens something: a 64 px square button, the focus ring and the hover of the library button. */
export function ThumbButton({ children, label, tooltip, onClick }: ThumbButtonProps) {
  return <IconButton icon={children} aria-label={label} tooltip={tooltip} variant="ghost" className={THUMB_BUTTON} onClick={onClick} />;
}
