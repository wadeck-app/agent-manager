/**
 * The ways to choose when the agent reads a message (todo #231), the options of the A/B test `send-priority` in the dock. The first one is the current look
 * (a full-width segmented control on its own line under the field); the others take no line of their own: the control sits in the row of the field.
 * Every variant keeps the same rules: After current step is the default, Interrupt now is armed for ONE message, Send turns red while it is armed.
 */
export const PRIORITY_VARIANTS = [
  { id: 'current', label: 'V0 Current', hint: 'Today: two segments, After current step and Interrupt now, on a line under the field with the transport.' },
  { id: 'split', label: 'V1 Split send', hint: 'A small chevron beside Send opens a two-item menu (After current step, Interrupt now). Nothing else on screen. Choosing Interrupt now arms it for one message.' },
  { id: 'bolt', label: 'V2 Bolt toggle', hint: 'One quiet lightning icon in the field row, off by default. Click arms the interruption for one message (tinted while armed); the tooltip says what is lost.' },
  { id: 'label', label: 'V3 Quiet label', hint: 'A tiny muted word in the field row ("after step"). Click switches it to "interrupt" in the warning colour, and back.' },
  { id: 'shortcut', label: 'V4 Shortcut only', hint: 'No control at all: Ctrl+Shift+Enter sends and interrupts at once. Send and its tooltip say so. Nothing to arm, nothing to see until needed.' },
  { id: 'pair', label: 'V5 Icon pair', hint: 'Two small icons in the field row (clock: after current step, lightning: interrupt now), the chosen one lightly highlighted; names in tooltips.' },
] as const;

export type PriorityVariant = (typeof PRIORITY_VARIANTS)[number]['id'];

/** What the page shows until the dock chooses another (and what every test without the dock sees). */
export const DEFAULT_PRIORITY_VARIANT: PriorityVariant = 'current';
