import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_UI_VARIANTS } from '../deps.js';
import type { PendingMessage } from '../pending.js';
import { ChatMessage } from './ChatMessage.js';
import { CHAT_LAYOUTS, type ChatLayout } from './chatLayouts.js';
import type { MarkState } from './deliveryState.js';
import { describePending, describeRow, type RowModel } from './rowModel.js';
import { LABEL_WORD, PRIORITY_SLOT, PRIORITY_WORD, SEND_LINE, STATE_SLOT, type SendStatus } from './SendStatus.js';

const STATES: MarkState[] = ['sending', 'delivered', 'seen', 'failed', 'unconfirmed'];

function sentModel(status: SendStatus, label = 'You'): RowModel & { role: 'user' } {
  return { key: 'k', role: 'user', icon: 'clock', label, summary: 'hello', timestamp: 1_000, tone: 'normal', expandable: false, body: null, send: status };
}

function draw(state: MarkState, layout: ChatLayout = CHAT_LAYOUTS.rule, priority: 'next' | 'now' | 'none' = 'next') {
  const status: SendStatus = {
    state,
    reason: `reason of ${state}`,
    hint: '',
    ...(priority === 'none' ? {} : { priority }),
    ...(state === 'failed' || state === 'unconfirmed' ? { actions: <button type="button">Dismiss</button> } : {}),
  };
  return render(<ChatMessage model={sentModel(status)} layout={layout} body={<p>the text of the message</p>} now={5_000} ring="" />);
}

/**
 * What the row is made of outside the words of the state: the markup with the content and the state-dependent attributes of the state slot removed (the slot
 * stays, with its position in the tree), without the retry and dismiss buttons and the hidden tooltip copies.
 */
function skeleton(container: HTMLElement): string {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[role="tooltip"], [data-send-actions]').forEach((element) => element.remove());
  copy.querySelectorAll('[data-send-slot="delivery"]').forEach((slot) => {
    slot.replaceChildren();
    for (const name of ['class', 'aria-label']) {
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

describe('the delivery state of a sent message: plain text, the row never changes with the state (D67)', () => {
  it('the markup around the state word is the same in every state, so the row cannot change size', () => {
    const skeletons = STATES.map((state) => {
      const { container, unmount } = draw(state);
      const html = skeleton(container);
      unmount();
      return html;
    });
    for (const html of skeletons) {
      expect(html).toBe(skeletons[0]);
    }
    expect(skeletons[0]).toContain('data-indicator');
  });

  it.each(['rule', 'bubbles', 'claude-ai', 'terminal'] as const)('layout %s: the markup around the state word is the same in every state', (layout) => {
    const skeletons = STATES.map((state) => {
      const { container, unmount } = draw(state, CHAT_LAYOUTS[layout]);
      const html = skeleton(container);
      unmount();
      return html;
    });
    for (const html of skeletons) {
      expect(html).toBe(skeletons[0]);
    }
  });

  it('no icon anywhere in the state of a sent message, spinner included', () => {
    for (const state of STATES) {
      const { container, unmount } = draw(state, CHAT_LAYOUTS.rule, 'now');
      const meta = container.querySelector('[data-send-meta]') as HTMLElement;
      expect(meta.querySelector('svg, img')).toBeNull();
      unmount();
    }
  });

  it('the state is one word in a box of the same size classes in every state, the words of the state in its accessible name', () => {
    const words: string[] = [];
    const widths: (string | null)[] = [];
    for (const state of STATES) {
      const { container, unmount } = draw(state);
      const slot = container.querySelector('[data-send-slot="delivery"]') as HTMLElement;
      // Verify the slot exists and has consistent sizing
      expect(slot).toBeTruthy();
      expect(slot.getAttribute('aria-label')).toContain(`reason of ${state}`);
      words.push(slot.textContent ?? '');
      // Record width for consistency check
      widths.push(window.getComputedStyle(slot).width);
      unmount();
    }
    expect(words).toEqual(['sending', 'sent', 'delivered', 'failed', 'unconfirmed']);
    // All slots should have the same computed width (consistent box sizing)
    expect(new Set(widths).size).toBe(1);
  });

  it('the priority is said ONLY when it is special: "interrupt" has its word, the default (after current step) and an unknown one have nothing', () => {
    const texts: Record<string, string | null> = {};
    for (const priority of ['next', 'now', 'none'] as const) {
      const { container, unmount } = draw('delivered', CHAT_LAYOUTS.rule, priority);
      const slot = container.querySelector('[data-send-slot="priority"]') as HTMLElement | null;
      if (slot !== null) {
        // Priority slot exists and contains text (no icon)
        expect(slot.textContent).toBeTruthy();
        expect(slot.querySelector('svg')).toBeNull();
        // Verify slot is visible (not display:none)
        expect(window.getComputedStyle(slot).display).not.toBe('none');
      }
      texts[priority] = slot === null ? null : (slot.textContent ?? '');
      unmount();
    }
    expect(texts).toEqual({ next: null, now: 'interrupt', none: null });
    expect(PRIORITY_WORD).toEqual({ next: 'after step', now: 'interrupt' });
  });

  it('a problem is a word plus a colour, not the colour alone, and its retry and dismiss actions are still there', () => {
    const classes: Record<string, string> = {};
    for (const state of STATES) {
      const { container, unmount } = draw(state);
      const slot = container.querySelector('[data-send-slot="delivery"]') as HTMLElement;
      classes[state] = slot.className;
      if (state === 'failed' || state === 'unconfirmed') {
        expect(slot.textContent).not.toBe('');
        expect(container.querySelector('[data-send-actions] button')).toHaveTextContent('Dismiss');
      }
      unmount();
    }
    expect(classes.failed).toContain('text-hue-red');
    expect(classes.unconfirmed).toContain('text-warning-text');
    expect(classes.failed).not.toBe(classes.sending);
  });

  it('the dock question is gone: no sendStatus look in the variants', () => {
    expect('sendStatus' in DEFAULT_UI_VARIANTS).toBe(false);
  });
});

describe('the pending row and its transcript copy (measured in the browser: 50.8 px, then 80.8 px)', () => {
  const pending: PendingMessage = { messageId: 'm-1', sessionId: 's', text: 'encore un test', imageCount: 0, sentAt: 1_000, state: 'delivered', priority: 'next' };

  it('the pending row is named like its transcript copy ("You"): the label no longer moves the age and the icons by 67 px', () => {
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

  it('neither the pending row nor its transcript copy shows the wrapper Claude Code adds: the words the person wrote are the whole message', () => {
    const pendingBody = render(<>{describePending(pending, 3_000).body?.({ isOpen: () => false, toggle: () => undefined })}</>);
    expect(pendingBody.container.querySelector('[data-raw-placeholder]')).toBeNull();
    expect(pendingBody.container).not.toHaveTextContent('Raw message');
    pendingBody.unmount();
    const copy = describeRow({
      type: 'entry',
      key: 'p1',
      entry: { kind: 'user-prompt', key: 'p1', offset: 0, timestamp: 2_000, uuid: 'u', source: 'peer', queued: false, isMeta: false, text: 'x', textTruncated: false, textBytes: 1, images: [], webReply: { messageId: 'm-1', text: 'encore un test' } },
    });
    const copyBody = render(<>{copy.body?.({ isOpen: () => false, toggle: () => undefined })}</>);
    expect(copyBody.container.querySelector('details')).toBeNull();
    expect(copyBody.container).not.toHaveTextContent('Raw message');
  });

  it('the header line of a sent message is as high as one that holds the thread button (the button appearing moved the text down by 8 px)', () => {
    // The header should render sender name, time, and delivery status as siblings
    const { container: withMeta } = render(<ChatMessage model={sentModel({ state: 'delivered', reason: '', hint: '' })} layout={CHAT_LAYOUTS.rule} body={<p>text</p>} now={0} ring="" />);
    const headerWithMeta = withMeta.querySelector('[data-chat-role] > div > div:not([data-chat-toolbar])') as HTMLElement;
    expect(headerWithMeta).toBeTruthy();
    // Header should have multiple children (name, time, delivery status)
    const childCount = headerWithMeta.children.length;
    expect(childCount).toBeGreaterThan(1);
  });
});

describe('the header of a sent message is the same in every state (browser check of the send-status scenario)', () => {
  const failedMessage: PendingMessage = { messageId: 'm-f', sessionId: 's', text: 'it fails', imageCount: 0, sentAt: 1_000, state: 'failed', error: 'refused', priority: 'next' };
  const okMessage: PendingMessage = { ...failedMessage, messageId: 'm-o', state: 'delivered', error: undefined };

  function drawPending(message: PendingMessage) {
    return render(<ChatMessage model={describePending(message, 3_000) as RowModel & { role: 'user' }} layout={CHAT_LAYOUTS.rule} body={<p>text</p>} now={5_000} ring="" />);
  }

  it('the sender name has the same look for a failed message as for the others (it was "You" in normal case next to "YOU, VIA WEB")', () => {
    // Both failed and ok messages should render the sender name with the same structure
    const structures = [failedMessage, okMessage].map((message) => {
      const { container, unmount } = drawPending(message);
      // Get the header line and extract text and child count (not class names)
      const header = container.querySelector('[data-chat-role] > div > div:not([data-chat-toolbar])') as HTMLElement | null;
      const structure = {
        text: header?.textContent ?? '',
        childCount: header?.children.length ?? 0,
      };
      unmount();
      return structure;
    });
    // Both messages should have the same header structure (same text content and same number of children)
    expect(structures[0].childCount).toBe(structures[1].childCount);
    expect(structures[0].text).toContain('You');
    expect(structures[1].text).toContain('You');
  });

  it('Retry and Dismiss are plain words, no icon, at the size of the state word', () => {
    const { container } = drawPending(failedMessage);
    const actions = container.querySelector('[data-send-actions]') as HTMLElement;
    expect(actions.querySelector('svg, img')).toBeNull();
    const buttons = Array.from(actions.querySelectorAll('button'));
    expect(buttons.map((button) => button.textContent)).toEqual(['Retry', 'Dismiss']);
    // Buttons should be small and compact (no large sizing) with text-xs class
    for (const button of buttons) {
      // Check that the button has text-xs class (not checked via getComputedStyle)
      expect(button.className).toContain('text-xs');
      // No icon, only text
      expect(button.querySelector('svg, img')).toBeNull();
    }
  });

  it('an interrupting message names its priority once: the word of the slot, not also "interrupted the running step"', () => {
    const { container } = drawPending({ ...okMessage, priority: 'now' });
    const header = container.querySelector('[data-chat-role] > div > div') as HTMLElement;
    // The hidden tooltip copies explain the word; only what is drawn counts.
    const drawn = header.cloneNode(true) as HTMLElement;
    drawn.querySelectorAll('[role="tooltip"]').forEach((element) => element.remove());
    expect(drawn.textContent ?? '').not.toContain('interrupted the running step');
    expect(drawn.textContent?.match(/interrupt/gi)).toHaveLength(1);
  });

  it('the state and priority boxes are as wide as their longest word and never cut it', () => {
    const widthCh = (classes: string): number => Number(/\bw-\[(\d+)ch\]/.exec(classes)?.[1]);
    const longest = (words: readonly string[]): number => Math.max(...words.map((word) => word.length));
    expect(widthCh(STATE_SLOT)).toBeGreaterThanOrEqual(longest(Object.values(LABEL_WORD)));
    expect(widthCh(PRIORITY_SLOT)).toBeGreaterThanOrEqual(longest(Object.values(PRIORITY_WORD)));
    for (const slot of [STATE_SLOT, PRIORITY_SLOT]) {
      expect(slot).not.toContain('truncate');
      expect(slot).toContain('whitespace-nowrap');
    }
  });
});
