/**
 * The design choices of the page that were A/B questions of the dock and are settled. There is no open question any more: what is left is the look the page
 * reads through `useUiVariant` (ui/UiVariants.tsx). The hand-over icon (look A, the destination window) and the depth step (8%, styles/agents.css) are not here:
 * they are fixed in their components and in the stylesheet.
 */
export const GROUP_HEADER = ['herdr', 'bar', 'pill'] as const;
export type GroupHeaderVariant = (typeof GROUP_HEADER)[number];

export interface UiVariantValues {
  /** Settled (user decision 2026-11-26: the Herdr look), not a dock question. */
  groupHeader: GroupHeaderVariant;
}

/** What the page shows (there is no dock question left to change it). */
export const DEFAULT_UI_VARIANTS: UiVariantValues = {
  groupHeader: 'herdr',
};
