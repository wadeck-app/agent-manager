/**
 * The design choices of the page. Most were A/B questions of the dock and are settled (the hand-over icon, look A, and the depth step, 8%, are fixed in their
 * components and in the stylesheet). One question is open: where the delivery state of a message you sent is drawn (`sendStatus`). The page reads the look
 * through `useUiVariant` (ui/UiVariants.tsx).
 */
export interface UiVariantOption {
  label: string;
  hint: string;
}

export interface UiQuestion<T extends string> {
  id: string;
  label: string;
  initial: T;
  options: Record<T, UiVariantOption>;
}

export const GROUP_HEADER = ['herdr', 'bar', 'pill'] as const;
export type GroupHeaderVariant = (typeof GROUP_HEADER)[number];

export const SEND_STATUS = ['slot', 'edge', 'bar', 'label', 'corner'] as const;
export type SendStatusVariant = (typeof SEND_STATUS)[number];

const SHIFT_FREE = ' Whatever the state (sending, sent, delivered, problem), the indicator keeps the same box, so the row never changes size when the state changes.';
const HOW_TO_SEE = ' HOW TO SEE IT: in the Scenario row of this dock pick "Send a message", select the agent, send a message in the composer and watch the YOU row.';

export const UI_QUESTIONS = {
  sendStatus: {
    id: 'ui-send-status',
    label: 'Send status',
    initial: 'slot',
    options: {
      slot: { label: 'A Header slot (default)', hint: 'The state icon (clock-like spinner, check, double check, warning) sits in a fixed 16 px slot at the right of the "YOU 8s ago" line.' + SHIFT_FREE + HOW_TO_SEE },
      edge: { label: 'B Far right', hint: 'The state icon sits in a fixed slot at the far right of the message, vertically centred on the first line of the text; the header line keeps only the name, the age and the priority icon.' + SHIFT_FREE + HOW_TO_SEE },
      bar: { label: 'C Colour bar', hint: 'No icon: a thin bar at the left edge of the message changes colour (grey sending, blue sent, green delivered, red problem, amber not confirmed). The state is in its tooltip and in its accessible name.' + SHIFT_FREE + HOW_TO_SEE },
      label: { label: 'D Text label', hint: 'The state is a small word (sending, sent, delivered, failed) in a fixed-width slot of the header line, coloured like the icon would be; the words of the problem stay in its tooltip.' + SHIFT_FREE + HOW_TO_SEE },
      corner: { label: 'E Corner overlay', hint: 'The state icon is drawn over the bottom-right corner of the message (absolute position, no space of its own in the flow); the text keeps a constant right margin so it never runs under the icon.' + SHIFT_FREE + HOW_TO_SEE },
    },
  },
} as const satisfies Record<string, UiQuestion<string>>;

export interface UiVariantValues {
  /** Settled (user decision 2026-11-26: the Herdr look), not a dock question. */
  groupHeader: GroupHeaderVariant;
  /** Where the delivery state of a message you sent is drawn (dock question). */
  sendStatus: SendStatusVariant;
}

/** What the page shows when no dock chose (and in a build without the dock). */
export const DEFAULT_UI_VARIANTS: UiVariantValues = {
  groupHeader: 'herdr',
  sendStatus: UI_QUESTIONS.sendStatus.initial,
};
