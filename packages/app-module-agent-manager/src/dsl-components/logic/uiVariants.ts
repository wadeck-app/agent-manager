/**
 * The design choices of the page. Every A/B question is settled (the hand-over icon, look A; the depth step, 8%; the delivery state of a message you sent,
 * plain text, D67) and fixed in its component or in the stylesheet. What remains is the group header look, read through `useUiVariant` (ui/UiVariants.tsx).
 */
export const GROUP_HEADER = ['herdr', 'bar', 'pill'] as const;
export type GroupHeaderVariant = (typeof GROUP_HEADER)[number];

export interface UiVariantValues {
  /** Settled (user decision 2026-11-26: the Herdr look), not a dock question. */
  groupHeader: GroupHeaderVariant;
}

/** What the page shows. */
export const DEFAULT_UI_VARIANTS: UiVariantValues = {
  groupHeader: 'herdr',
};
