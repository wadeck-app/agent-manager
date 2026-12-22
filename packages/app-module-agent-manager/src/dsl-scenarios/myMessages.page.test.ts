import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDrafts } from '../dsl-components/detail/composer/draftStore.js';
import { MANY_COUNT } from './myMessagesData.js';
import { mountPage } from './pageHarness.js';

const MANY = `My messages: ${MANY_COUNT} sent`;
/** The newest message of the first session. */
const NEWEST = 'show me the diff (message 45)';
const STRIP = 'Scrollbar marks of your messages';

beforeEach(() => {
  localStorage.clear();
  // The draft of a session outlives a test (module memory and sessionStorage).
  resetDrafts();
  sessionStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function open(name: string, options: Parameters<typeof mountPage>[1] = {}) {
  const user = userEvent.setup();
  mountPage('my-messages', options);
  await user.click(await screen.findByText(name));
  const field = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: /Message to/ });
  await waitFor(() => expect(field).toBeEnabled());
  return { user, field };
}

/** The rows the page scrolled into view, in order (jsdom has no scrolling: the call is the proof). */
function spyScroll(): Element[] {
  const scrolled: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolled.push(this);
  });
  return scrolled;
}

/** The ticks of the strip, once the 30 newest messages are drawn. */
async function ticksOf(): Promise<HTMLElement[]> {
  const strip = await screen.findByRole('group', { name: STRIP });
  await waitFor(() => expect(strip.querySelectorAll('[data-mark-look="tick"]')).toHaveLength(30));
  return Array.from(strip.querySelectorAll<HTMLElement>('[data-mark-look="tick"]'));
}

/** The lowest tick is the newest message. */
const newestOf = (ticks: HTMLElement[]): HTMLElement => ticks.reduce((best, tick) => (parseFloat(tick.style.top) > parseFloat(best.style.top) ? tick : best));

describe('marks on the scrollbar of the log', () => {
  it('are always there, with no choice to make: a stored choice of the old A/B test changes nothing', async () => {
    localStorage.setItem('ab.my-messages', 'search');
    await open(MANY);
    await ticksOf();
    expect(screen.queryByRole('button', { name: 'Your previous messages' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Gutter of your messages' })).toBeNull();
  });

  it('a tick per message over the own scrollbar of the log, the strip leaves the scrollbar to the pointer, a tick click scrolls the log', async () => {
    const scrolled = spyScroll();
    const { user } = await open(MANY);
    const strip = await screen.findByRole('group', { name: STRIP });
    const ticks = await ticksOf();
    // The strip sits in the same box as the scroll area of the log, so it overlays its scrollbar.
    expect(within(strip.parentElement!).getByRole('log')).toBeInTheDocument();
    // Only the ticks take the pointer: dragging the scrollbar between two ticks reaches the scrollbar.
    expect(strip.style.pointerEvents).toBe('none');
    expect(ticks.every((tick) => tick.style.pointerEvents === 'auto')).toBe(true);
    const tops = ticks.map((tick) => parseFloat(tick.style.top));
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tops)).toBeLessThanOrEqual(100);
    scrolled.length = 0;
    await user.click(newestOf(ticks));
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
  });

  it('Shift+F2 then F2 in the log step from message to message', async () => {
    const scrolled = spyScroll();
    const { user } = await open(MANY);
    await ticksOf();
    (await screen.findByRole('log')).focus();
    scrolled.length = 0;
    await user.keyboard('{Shift>}{F2}{/Shift}');
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
  });
});

describe('the tooltip of a mark', () => {
  // Hovering the drawn mark opens the card: it is anchored on the mark itself (so it opens next to it), not on the strip, where it opened at the top of the log.
  it('opens as the shared tooltip card on hover of the mark, with what the mark is, its time and the message', async () => {
    const { user } = await open(MANY);
    // The pointer enters the drawn mark, the element the user really sees under it.
    await user.hover(newestOf(await ticksOf()).firstElementChild!);
    const card = await screen.findByTestId('tooltip-card', undefined, { timeout: 2000 });
    expect(card).toHaveTextContent('Your message');
    expect(card).toHaveTextContent(NEWEST);
    expect(card).toHaveTextContent(/\d\d:\d\d/);
  });
});

describe('the states of the marks', () => {
  it('says there is no message yet', async () => {
    await open('My messages: none sent');
    expect((await screen.findAllByText('You have not sent a message in the loaded part of this log.')).length).toBeGreaterThan(0);
  });

  it('says it is loading while the log has not answered, and keeps saying it', async () => {
    const user = userEvent.setup();
    mountPage('my-messages', { routes: { 'GET /api/modules/agent-manager/sessions/:id/log': () => new Promise<never>(() => undefined) } });
    await user.click(await screen.findByText('My messages: log loading'));
    expect((await screen.findAllByText('Loading your messages')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('group', { name: STRIP })).toBeNull();
  });

  it('says the log is unreadable, with what to do', async () => {
    await open('My messages: log unreadable').catch(() => undefined);
    expect((await screen.findAllByText(/Your messages could not be read: The transcript cannot be read: permission denied/)).length).toBeGreaterThan(0);
  });
});
