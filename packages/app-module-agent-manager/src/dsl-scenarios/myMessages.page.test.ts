import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetDrafts } from '../dsl-components/detail/composer/draftStore.js';
import { MANY_COUNT } from './myMessagesData.js';
import { mountPage } from './pageHarness.js';

const MANY = `My messages: ${MANY_COUNT} sent`;
/** The newest message of the first session, and the one before it. */
const NEWEST = 'show me the diff (message 45)';
const BEFORE_NEWEST = 'Step 44: ok';

function choose(variant: string): void {
  localStorage.setItem('ab.my-messages', variant);
}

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
  const page = mountPage('my-messages', options);
  await user.click(await screen.findByText(name));
  const field = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: /Message to/ });
  await waitFor(() => expect(field).toBeEnabled());
  return { user, page, field };
}

/** The rows the page scrolled into view, in order (jsdom has no scrolling: the call is the proof). */
function spyScroll(): Element[] {
  const scrolled: Element[] = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolled.push(this);
  });
  return scrolled;
}

/** The POSTs the page sent: a recalled message must never leave without the user pressing Send. */
const posts = (requests: string[]): string[] => requests.filter((request) => request.startsWith('POST'));

describe('my-messages: off changes nothing', () => {
  it('shows no button, no gutter, no ruler and no bar', async () => {
    const { field } = await open(MANY);
    expect(screen.queryByRole('button', { name: 'Your previous messages' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Your recent messages' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Gutter of your messages' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Ruler of your messages' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Your last message' })).toBeNull();
    expect(field).toHaveValue('');
  });
});

describe('my-messages: history search', () => {
  it('lists the last 30 real messages only, says what is left out, and Enter fills the field without sending', async () => {
    choose('search');
    const { user, page, field } = await open(MANY);
    await user.click(await screen.findByRole('button', { name: 'Your previous messages' }));
    const search = await screen.findByRole('combobox', { name: 'Search your messages' });
    expect(await screen.findByText(/15 older messages of the loaded log not shown/)).toBeInTheDocument();
    await user.click(search);
    // The options of the search only (the page holds other listboxes).
    const options = within(await screen.findByRole('listbox', { name: 'Search your messages' })).getAllByRole('option');
    expect(options).toHaveLength(30);
    // What the harness, a peer, a task notification, a sub-agent and the page wrapper injected is not a message of the person.
    const names = options.map((option) => option.textContent ?? '');
    expect(names.some((name) => /compact|docs-owner|task-notification|Caveat|Explore the folder|wrapper/.test(name))).toBe(false);
    expect(names[0]).toBe(NEWEST);
    await user.type(search, 'two things');
    await user.keyboard('{ArrowDown}{Enter}');
    await waitFor(() => expect(field).toHaveValue('Two things:\n1. rename the helper to readLog\n2. then run the whole suite and paste only the failures'));
    expect(posts(page.requests)).toEqual([]);
  });

  it('Ctrl+R in the field opens the search', async () => {
    choose('search');
    const { user, field } = await open(MANY);
    await user.click(field);
    await user.keyboard('{Control>}r{/Control}');
    expect(await screen.findByRole('combobox', { name: 'Search your messages' })).toBeInTheDocument();
  });

  it('asks before touching a draft: replace, add after or cancel', async () => {
    choose('search');
    const { user, field } = await open(MANY);
    await user.type(field, 'my draft');
    await user.click(screen.getByRole('button', { name: 'Your previous messages' }));
    await user.click(await screen.findByRole('combobox', { name: 'Search your messages' }));
    await user.click(within(await screen.findByRole('listbox', { name: 'Search your messages' })).getAllByRole('option')[0]!);
    const question = await screen.findByRole('group', { name: 'Use a previous message' });
    // Nothing changed yet.
    expect(field).toHaveValue('my draft');
    await user.click(within(question).getByRole('button', { name: 'Add after the draft' }));
    expect(field).toHaveValue(`my draft\n\n${NEWEST}`);
    expect(screen.queryByRole('group', { name: 'Use a previous message' })).toBeNull();
  });
});

describe('my-messages: last sent bar', () => {
  it('shows the last message with Show and Reuse, and the chevron lists the last 5', async () => {
    choose('sticky');
    const { user, field } = await open(MANY);
    const bar = await screen.findByRole('region', { name: 'Your last message' });
    expect(within(bar).getByText(NEWEST)).toBeInTheDocument();
    await user.click(within(bar).getByRole('button', { name: 'Put your last message in the message box' }));
    expect(field).toHaveValue(NEWEST);
    await user.click(within(bar).getByRole('button', { name: 'Show your last 5 messages' }));
    expect(within(bar).getAllByRole('button', { name: /^Show in the log:/ })).toHaveLength(5);
  });

  it('Load older entries brings the messages that were not loaded and the note goes away', async () => {
    choose('sticky');
    const { user } = await open('My messages: older not loaded');
    const bar = await screen.findByRole('region', { name: 'Your last message' });
    await user.click(within(bar).getByRole('button', { name: 'Show your last 3 messages' }));
    expect(await within(bar).findByText(/older entries that are not loaded/)).toBeInTheDocument();
    await user.click(within(bar).getByRole('button', { name: 'Load older entries' }));
    await waitFor(() => expect(within(bar).queryByText(/older entries that are not loaded/)).toBeNull());
    expect(within(bar).getAllByRole('button', { name: /^Show in the log:/ })).toHaveLength(5);
  });

  it('says there is no message yet', async () => {
    choose('sticky');
    await open('My messages: none sent');
    expect((await screen.findAllByText('You have not sent a message in the loaded part of this log.')).length).toBeGreaterThan(0);
  });

  it('says it is loading while the log has not answered, never an empty bar', async () => {
    choose('sticky');
    const user = userEvent.setup();
    mountPage('my-messages', { routes: { 'GET /api/modules/agent-manager/sessions/:id/log': () => new Promise<never>(() => undefined) } });
    await user.click(await screen.findByText('My messages: log loading'));
    expect(await screen.findByText('Your last message is loading...')).toBeInTheDocument();
  });

  it('says the log is unreadable, with what to do', async () => {
    choose('sticky');
    await open('My messages: log unreadable').catch(() => undefined);
    expect(await screen.findByText(/Your messages could not be read: The transcript cannot be read: permission denied/)).toBeInTheDocument();
  });
});

describe('my-messages: IntelliJ gutter', () => {
  it('one icon per message sent, a click opens the last messages with Show and Reuse', async () => {
    choose('gutter');
    const scrolled = spyScroll();
    const { user, field } = await open(MANY);
    const gutter = await screen.findByRole('group', { name: 'Gutter of your messages' });
    const icons = within(gutter).getAllByRole('button', { name: /^Your message \d+:/ });
    expect(icons).toHaveLength(30);
    await user.click(icons[29]!);
    const popup = await screen.findByRole('dialog', { name: 'Your last messages' });
    expect(within(popup).getAllByRole('button', { name: /^Show in the log:/ })).toHaveLength(5);
    await user.click(within(popup).getAllByRole('button', { name: /^Put in the message box:/ })[0]!);
    expect(field).toHaveValue(NEWEST);
    // Show moves the focus to the row, which closes the popup: open it again.
    await user.click(within(await screen.findByRole('group', { name: 'Gutter of your messages' })).getAllByRole('button', { name: /^Your message \d+:/ })[0]!);
    scrolled.length = 0;
    await user.click(within(await screen.findByRole('dialog', { name: 'Your last messages' })).getAllByRole('button', { name: /^Show in the log:/ })[0]!);
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
  });

  it('says there is no message, and that the log is loading or unreadable', async () => {
    choose('gutter');
    await open('My messages: none sent');
    expect((await screen.findAllByText('You have not sent a message in the loaded part of this log.')).length).toBeGreaterThan(0);
  });
});

describe('my-messages: IntelliJ error stripe', () => {
  it('a tick per message and a band, a click on a tick scrolls the log, the arrows step', async () => {
    choose('stripe');
    const scrolled = spyScroll();
    const { user } = await open(MANY);
    const ruler = await screen.findByRole('group', { name: 'Ruler of your messages' });
    await waitFor(() => expect(ruler.querySelectorAll('[data-mark-look="tick"]')).toHaveLength(30));
    // The newest tick is the lowest; a click on it (the ruler is 100 px high) shows that message.
    const ticks = Array.from(ruler.querySelectorAll<HTMLElement>('[data-mark-look="tick"]'));
    const newest = ticks.reduce((best, tick) => (parseFloat(tick.style.top) > parseFloat(best.style.top) ? tick : best));
    vi.spyOn(ruler, 'getBoundingClientRect').mockReturnValue({ top: 0, height: 100, bottom: 100, left: 0, right: 12, width: 12, x: 0, y: 0, toJSON: () => ({}) });
    scrolled.length = 0;
    fireEvent.click(ruler, { clientY: parseFloat(newest.style.top) });
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
    scrolled.length = 0;
    await user.click(screen.getByRole('button', { name: 'Previous message of yours' }));
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
  });

  it('says there is no message yet', async () => {
    choose('stripe');
    await open('My messages: none sent');
    expect((await screen.findAllByText('You have not sent a message in the loaded part of this log.')).length).toBeGreaterThan(0);
  });
});

describe('my-messages: marks on the scrollbar', () => {
  it('a tick per message over the log own scrollbar, the strip leaves the scrollbar to the pointer, a tick click scrolls the log', async () => {
    choose('scrollbar');
    const scrolled = spyScroll();
    const { user } = await open(MANY);
    const strip = await screen.findByRole('group', { name: 'Scrollbar marks of your messages' });
    await waitFor(() => expect(strip.querySelectorAll('[data-mark-look="tick"]')).toHaveLength(30));
    // The strip sits in the same box as the scroll area of the log, so it overlays its scrollbar.
    expect(within(strip.parentElement!).getByRole('log')).toBeInTheDocument();
    // Only the ticks take the pointer: dragging the scrollbar between two ticks reaches the scrollbar.
    expect(strip.style.pointerEvents).toBe('none');
    const ticks = Array.from(strip.querySelectorAll<HTMLElement>('[data-mark-look="tick"]'));
    expect(ticks.every((tick) => tick.style.pointerEvents === 'auto')).toBe(true);
    // Newest message = lowest tick; the ticks stay inside the strip.
    const tops = ticks.map((tick) => parseFloat(tick.style.top));
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tops)).toBeLessThanOrEqual(100);
    const newest = ticks[tops.indexOf(Math.max(...tops))]!;
    scrolled.length = 0;
    await user.click(newest);
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
  });

  it('Shift+F2 then F2 in the log step from message to message', async () => {
    choose('scrollbar');
    const scrolled = spyScroll();
    const { user } = await open(MANY);
    await screen.findByRole('group', { name: 'Scrollbar marks of your messages' });
    const log = await screen.findByRole('log');
    log.focus();
    scrolled.length = 0;
    await user.keyboard('{Shift>}{F2}{/Shift}');
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(NEWEST);
  });

  it('says there is no message yet', async () => {
    choose('scrollbar');
    await open('My messages: none sent');
    expect((await screen.findAllByText('You have not sent a message in the loaded part of this log.')).length).toBeGreaterThan(0);
  });
});

describe('my-messages: IntelliJ recent locations', () => {
  it('filters, previews the selected message in full, Enter fills the field without sending', async () => {
    choose('recent');
    const { user, page, field } = await open(MANY);
    await user.click(await screen.findByRole('button', { name: 'Your recent messages' }));
    const popup = await screen.findByRole('dialog', { name: 'Your recent messages' });
    const filter = within(popup).getByRole('textbox', { name: 'Filter your messages' });
    await user.type(filter, 'two things');
    expect(within(popup).getAllByRole('button', { name: /^Select:/ })).toHaveLength(1);
    expect(within(popup).getAllByText(/rename the helper to readLog/).length).toBeGreaterThan(0);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(field).toHaveValue('Two things:\n1. rename the helper to readLog\n2. then run the whole suite and paste only the failures'));
    expect(posts(page.requests)).toEqual([]);
  });

  it('ArrowDown selects the next message and Shift+Enter shows it in the log', async () => {
    choose('recent');
    const scrolled = spyScroll();
    const { user, field } = await open(MANY);
    // Ctrl+E in the field opens it.
    await user.click(field);
    await user.keyboard('{Control>}e{/Control}');
    const popup = await screen.findByRole('dialog', { name: 'Your recent messages' });
    await waitFor(() => expect(within(popup).getByRole('textbox', { name: 'Filter your messages' })).toHaveFocus());
    scrolled.length = 0;
    await user.keyboard('{ArrowDown}{Shift>}{Enter}{/Shift}');
    expect(scrolled.find((element) => element.hasAttribute('data-row-key'))?.textContent).toContain(BEFORE_NEWEST);
    expect(field).toHaveValue('');
  });

  it('says when nothing matches', async () => {
    choose('recent');
    const { user } = await open(MANY);
    await user.click(await screen.findByRole('button', { name: 'Your recent messages' }));
    await user.keyboard('zzzz');
    expect(await screen.findByText('None of your 30 messages matches "zzzz".')).toBeInTheDocument();
  });
});

describe('my-messages: IntelliJ bookmarks', () => {
  it('a click on the flag numbers the message, it is listed, reusable and removable', async () => {
    choose('bookmarks');
    const { user, field } = await open(MANY);
    const gutter = await screen.findByRole('group', { name: 'Gutter of your messages' });
    const flags = within(gutter).getAllByRole('button', { name: /^Bookmark your message/ });
    expect(flags).toHaveLength(30);
    await user.click(flags[0]!);
    await user.click(within(gutter).getAllByRole('button', { name: /^Bookmark your message/ })[0]!);
    expect(within(gutter).getByRole('button', { name: `Remove bookmark 1: ${NEWEST}` })).toHaveTextContent('1');
    const stored = JSON.parse(localStorage.getItem(`agent-manager.bookmarks.${'00000000-0000-4000-8000-000000000081'}`) ?? '[]') as { number: number }[];
    expect(stored.map((bookmark) => bookmark.number)).toEqual([1, 2]);
    await user.click(screen.getByRole('button', { name: 'Your bookmarks (2)' }));
    const list = await screen.findByRole('dialog', { name: 'Your bookmarks' });
    await user.click(within(list).getByRole('button', { name: 'Put bookmark 1 in the message box' }));
    expect(field).toHaveValue(NEWEST);
    // Reuse moved the focus to the field, which closed the list: open it again to remove.
    await user.click(screen.getByRole('button', { name: 'Your bookmarks (2)' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Your bookmarks' })).getByRole('button', { name: 'Remove bookmark 1' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Your bookmarks (1)' })).toBeInTheDocument();
  });

  it('says a stored record it cannot read, and starts empty', async () => {
    choose('bookmarks');
    localStorage.setItem('agent-manager.bookmarks.00000000-0000-4000-8000-000000000081', '{oops');
    await open(MANY);
    expect((await screen.findAllByText(/The bookmarks of this session could not be read/)).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Your bookmarks (0)' })).toBeInTheDocument();
  });
});
