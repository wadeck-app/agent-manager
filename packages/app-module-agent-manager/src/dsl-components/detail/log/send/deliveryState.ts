import type { DeliveryUi } from '#dsl-components/detail/deps.js';

/** The words and the colour of a delivery state of a sent message (plain text: no icon, D67). */
const LOOK: Record<DeliveryUi | 'unconfirmed', { label: string; text: string }> = {
  sending: { label: 'Sending', text: 'text-muted' },
  delivered: { label: 'Delivered', text: 'text-hue-green' },
  seen: { label: 'Seen by the agent', text: 'text-hue-green' },
  failed: { label: 'Problem', text: 'text-hue-red' },
  unconfirmed: { label: 'Not confirmed', text: 'text-warning-text' },
};

export type MarkState = DeliveryUi | 'unconfirmed';

/** The words of a delivery state: its name, then why and what to do (the tooltip and the accessible name of the state word). */
export function deliveryWords(state: MarkState, reason = '', hint = ''): string {
  return [LOOK[state].label, [reason, hint].filter((part) => part !== '').join('. ')].filter((part) => part !== '').join(': ');
}

/** The text colour of a delivery state. */
export function deliveryTextClass(state: MarkState): string {
  return LOOK[state].text;
}
