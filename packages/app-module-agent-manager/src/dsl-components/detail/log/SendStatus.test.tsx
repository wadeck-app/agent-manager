import { render } from '@testing-library/react';
import { Clock } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_UI_VARIANTS, SEND_STATUS, type SendStatusVariant } from '../deps.js';
import { UiVariantsContext } from '../deps.js';
import type { PendingMessage } from '../pending.js';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS, type ChatLayout } from './chatLayouts.js';
import type { MarkState } from './DeliveryMark.js';
import { describePending, describeRow, type RowModel } from './rowModel.js';
import { SEND_LINE, SEND_SLOT, type SendStatus } from './SendStatus.js';

const STATES: MarkState[] = ['sending', 'delivered', 'seen', 'failed', 'unconfirmed'];

function sentModel(status: SendStatus, label = 'You, via web'): RowModel & { role: 'user' } {
  return { key: 'k', role: 'user', icon: Clock, iconClass: '', label, summary: 'hello', timestamp: 1_000, tone: 'normal', expandable: false, body: null, send: status };
}

function draw(variant: SendStatusVariant, state: MarkState, layout: ChatLayout = CHAT_LAYOUTS.rule, priority: 'next' | 'now' | 'none' = 'next') {
  const status: SendStatus = {
    state,
    reason: `reason of ${state}`,
    hint: '',
    ...(priority === 'none' ? {} : { priority }),
    ...(state === 'failed' || state === 'unconfirmed' ? { actions: <button type="button">Dismiss</button> } : {}),
  };
  return render(
    <UiVariantsContext.Provider value={{ ...DEFAULT_UI_VARIANTS, sendStatus: variant }}>
      <ChatMessage model={sentModel(status)} layout={layout} body={<p>the text of the message</p>} now={5_000} ring="" />
    </UiVariantsContext.Provider>,
  );
}

/**
 * What the row is made of outside the state indicator: the markup with the content and the state-dependent attributes of the indicator removed (its slot or bar
 * stays, with its position in the tree), without the retry and dismiss buttons and the hidden tooltip copies.
 */
function skeleton(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[role="tooltip"], [data-send-actions]').forEach((element) => element.remove());
  copy.querySelectorAll('[data-send-slot="delivery"], [data-send-bar]').forEach((slot) => {
    slot.replaceChildren();
    for (const name of ['class', 'aria-label', 'data-send-bar', 'data-state']) {
      slot.removeAttribute(name);
    }
    slot.setAttribute('data-indicator', '');
  });
  copy.querySelectorAll('*').forEach((element) => {
    element.removeAttribute('id');
    element.removeAttribute('aria-describedby');
  });
  return copy.innerHTML;
}

describe('the delivery state of a sent message: the row never changes with the state (the five looks of the A/B question)', () => {
  it.each(SEND_STATUS)('look %s: the markup around the indicator is the same in every state, so the row cannot change size', (variant) => {
    const skeletons = STATES.map((state) => {
      const { container, unmount } = draw(variant, state);
      const html = skeleton(container);
      unmount();
      return html;
    });
    for (const html of skeletons) {
      expect(html).toBe(skeletons[0]);
    }
    // Something is drawn: the indicator is there (a slot, a bar), not an empty look.
    expect(skeletons[0]).toContain('data-indicator');
  });

  it.each(SEND_STATUS)('look %s: the priority slot is there with or without a priority, in the same box', (variant) => {
    const withPriority = draw(variant, 'delivered');
    const slotWith = withPriority.container.querySelector('[data-send-slot="priority"]') as HTMLElement;
    expect(slotWith.className).toBe(SEND_SLOT);
    expect(slotWith.querySelector('svg')).not.toBeNull();
    withPriority.unmount();
    const without = draw(variant, 'delivered', CHAT_LAYOUTS.rule, 'none');
    const slotWithout = without.container.querySelector('[data-send-slot="priority"]') as HTMLElement;
    expect(slotWithout.className).toBe(SEND_SLOT);
    expect(slotWithout.querySelector('svg')).toBeNull();
  });

  it.each(['slot', 'edge', 'corner'] as const)('look %s: the state icon is in a box of the width of the icon of the log in every state', (variant) => {
    for (const state of STATES) {
      const { container, unmount } = draw(variant, state);
      const slot = container.querySelector('[data-send-slot="delivery"]') as HTMLElement;
      expect(slot.className).toContain('w-am-icon-sm');
      expect(slot.querySelector('svg')).not.toBeNull();
      unmount();
    }
  });

  it('A header slot: the icon is in the header line, after the age (a box of the size of the icon)', () => {
    const { container } = draw('slot', 'delivered');
    const header = container.querySelector('[data-chat-role] > div > div') as HTMLElement;
    const slot = header.querySelector('[data-send-slot="delivery"]') as HTMLElement;
    expect(slot).not.toBeNull();
    expect(slot.className).toBe(SEND_SLOT);
    expect(header.className).toContain(SEND_LINE);
  });

  it('B far right: the icon is out of the header line, at the right edge of the first text line, in a box of fixed width and one line high', () => {
    const { container } = draw('edge', 'seen');
    const header = container.querySelector('[data-chat-role] > div > div') as HTMLElement;
    expect(header.querySelector('[data-send-slot="delivery"]')).toBeNull();
    const body = container.querySelector('[data-send-body="edge"]') as HTMLElement;
    const slot = body.querySelector('[data-send-slot="delivery"]') as HTMLElement;
    expect(slot.className).toContain('absolute');
    expect(slot.className).toContain('right-0');
    expect(slot.className).toContain('w-am-icon-sm');
    expect(slot.style.height).toBe('1lh');
    expect(body.className).toContain('pr-6');
  });

  it('C colour bar: no icon, an absolute bar whose colour follows the state, the state in its accessible name', () => {
    const colors: string[] = [];
    for (const state of STATES) {
      const { container, unmount } = draw('bar', state);
      expect(container.querySelector('[data-send-slot="delivery"]')).toBeNull();
      const bar = container.querySelector('[data-send-bar]') as HTMLElement;
      expect(bar.getAttribute('data-send-bar')).toBe(state);
      expect(bar.getAttribute('aria-label')).toContain(`reason of ${state}`);
      expect((bar.parentElement as HTMLElement).className).toContain('absolute');
      colors.push(bar.className.match(/bg-[a-z-]+/)?.[0] ?? '');
      unmount();
    }
    expect(colors).toEqual(['bg-muted', 'bg-hue-blue', 'bg-hue-green', 'bg-hue-red', 'bg-warning']);
  });

  it('D text label: a word in a fixed-width slot (sending, sent, delivered, failed, unconfirmed), the words of the state in its accessible name', () => {
    const words: string[] = [];
    for (const state of STATES) {
      const { container, unmount } = draw('label', state);
      const slot = container.querySelector('[data-send-slot="delivery"]') as HTMLElement;
      expect(slot.className).toContain('w-20');
      expect(slot.className).toContain('h-am-icon-sm');
      expect(slot.getAttribute('aria-label')).toContain(`reason of ${state}`);
      expect(slot.querySelector('svg')).toBeNull();
      words.push(slot.textContent ?? '');
      unmount();
    }
    expect(words).toEqual(['sending', 'sent', 'delivered', 'failed', 'unconfirmed']);
  });

  it('E corner overlay: the icon is absolute at the bottom-right corner of the body, which keeps a constant right margin', () => {
    const { container } = draw('corner', 'delivered');
    const body = container.querySelector('[data-send-body="corner"]') as HTMLElement;
    const slot = body.querySelector('[data-send-slot="delivery"]') as HTMLElement;
    expect(slot.className).toContain('absolute');
    expect(slot.className).toContain('bottom-0');
    expect(slot.className).toContain('right-0');
    expect(body.className).toContain('pr-6');
  });

  it.each(['rule', 'bubbles', 'claude-ai', 'terminal'] as const)('layout %s: every look keeps the same markup around the indicator in every state', (layout) => {
    for (const variant of SEND_STATUS) {
      const skeletons = STATES.map((state) => {
        const { container, unmount } = draw(variant, state, CHAT_LAYOUTS[layout]);
        const html = skeleton(container);
        unmount();
        return html;
      });
      for (const html of skeletons) {
        expect(html).toBe(skeletons[0]);
      }
    }
  });

  it('the default look is A (the slot in the header line)', () => {
    expect(DEFAULT_UI_VARIANTS.sendStatus).toBe('slot');
  });
});

describe('the pending row and its transcript copy (measured in the browser: 50.8 px, then 80.8 px)', () => {
  const pending: PendingMessage = { messageId: 'm-1', sessionId: 's', text: 'encore un test', imageCount: 0, sentAt: 1_000, state: 'delivered', priority: 'next' };

  it('the pending row is named like its transcript copy ("You, via web"): the label no longer moves the age and the icons by 67 px', () => {
    const copy = describeRow({
      type: 'entry',
      key: 'p1',
      entry: { kind: 'user-prompt', key: 'p1', offset: 0, timestamp: 2_000, uuid: 'u', source: 'peer', queued: false, isMeta: false, text: 'x', textTruncated: false, textBytes: 1, images: [], webReply: { messageId: 'm-1', text: 'encore un test' } },
    });
    expect(describePending(pending, 3_000).label).toBe(copy.label);
  });

  it('both rows carry their state as a send status (not as free-form trailing marks), the pending one with its priority', () => {
    const model = describePending(pending, 3_000);
    expect(model.trailing).toBeUndefined();
    expect(model.send).toMatchObject({ state: 'delivered', priority: 'next' });
  });

  it('the pending row has the "Raw message" line of its transcript copy (the copy adding it grew the row by 22 px)', () => {
    const pendingBody = render(<>{describePending(pending, 3_000).body?.({ isOpen: () => false, toggle: () => undefined })}</>);
    expect(pendingBody.container.querySelector('[data-raw-placeholder]')).toHaveTextContent('Raw message');
    pendingBody.unmount();
    const copy = describeRow({
      type: 'entry',
      key: 'p1',
      entry: { kind: 'user-prompt', key: 'p1', offset: 0, timestamp: 2_000, uuid: 'u', source: 'peer', queued: false, isMeta: false, text: 'x', textTruncated: false, textBytes: 1, images: [], webReply: { messageId: 'm-1', text: 'encore un test' } },
    });
    const copyBody = render(<>{copy.body?.({ isOpen: () => false, toggle: () => undefined })}</>);
    expect(copyBody.container.querySelector('details > summary')).toHaveTextContent('Raw message');
  });

  it('the header line of a sent message is as high as one that holds the thread button (the button appearing moved the text down by 8 px)', () => {
    const { container } = render(<ChatMessage model={sentModel({ state: 'delivered', reason: '', hint: '' })} layout={CHAT_LAYOUTS.rule} body={<p>text</p>} now={0} ring="" />);
    expect((container.querySelector('[data-chat-role] > div > div') as HTMLElement).className).toContain(SEND_LINE);
  });
});
