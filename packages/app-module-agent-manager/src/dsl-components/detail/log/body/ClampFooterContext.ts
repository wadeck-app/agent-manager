import { createContext } from 'react';

/** What a clamped message (ClampedBody) offers its content. */
export interface ClampSlot {
  /** Where the notes of the content ("Shortened: show the full text") are drawn: between the clamped text and "Show more", so the fade never hides them. Null until mounted. */
  footer: HTMLElement | null;
  /** Opens or closes the clamp: the full text of a shortened message replaces the preview AND is shown, not cut again to a few lines. */
  setOpen: (open: boolean) => void;
}

/** Undefined: the message is not clamped (the note sits right under the text). */
export const ClampFooterContext = createContext<ClampSlot | undefined>(undefined);
