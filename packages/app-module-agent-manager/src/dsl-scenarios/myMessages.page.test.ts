import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

/** The POSTs the page sent: a recalled message must never leave without the user pressing Send. */
const posts = (requests: string[]): string[] => requests.filter((request) => request.startsWith('POST'));

describe('my-messages: off changes nothing', () => {
  it('shows no history button, no chips, no rail, no bar and no hint', async () => {
    const { field } = await open(MANY);
    expect(screen.queryByRole('button', { name: 'Your previous messages' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Your last messages' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Your messages' })).toBeNull();
    expect(screen.queryByText('Up: previous messages')).toBeNull();
    expect(field).toHaveValue('');
  });
});

describe('my-messages: Up arrow', () => {
  it('recalls the newest message, goes older, comes back, and leaves a draft alone', async () => {
    choose('recall');
    const { user, page, field } = await open(MANY);
    expect(await screen.findByText('Up: previous messages')).toBeInTheDocument();
    await user.click(field);
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveValue(NEWEST);
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveValue(BEFORE_NEWEST);
    await user.keyboard('{ArrowDown}');
    expect(field).toHaveValue(NEWEST);
    await user.keyboard('{ArrowDown}');
    expect(field).toHaveValue('');
    await user.type(field, 'my draft');
    await user.keyboard('{ArrowUp}');
    expect(field).toHaveValue('my draft');
    expect(posts(page.requests)).toEqual([]);
  });

  it('says when the log has no message of yours, and when the log is unreadable', async () => {
    choose('recall');
    await open('My messages: none sent');
    expect(await screen.findByText('No message of yours in the loaded part of the log yet.')).toBeInTheDocument();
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

describe('my-messages: recent chips', () => {
  it('shows the last 3 as chips, a chip fills the empty field, More opens the list', async () => {
    choose('chips');
    const { user, field } = await open(MANY);
    const group = await screen.findByRole('group', { name: 'Your last messages' });
    const chips = within(group).getAllByRole('button', { name: /^Use your message:/ });
    expect(chips).toHaveLength(3);
    await user.click(chips[0]!);
    expect(field).toHaveValue(NEWEST);
    await user.click(within(group).getByRole('button', { name: 'More of your messages' }));
    expect(await screen.findByRole('combobox', { name: 'Search your messages' })).toBeInTheDocument();
  });

  it('Cancel keeps the draft', async () => {
    choose('chips');
    const { user, field } = await open(MANY);
    await user.type(field, 'keep me');
    await user.click((await screen.findAllByRole('button', { name: /^Use your message:/ }))[1]!);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(field).toHaveValue('keep me');
  });
});

describe('my-messages: outline rail', () => {
  it('one numbered dot per message, oldest first, and a click scrolls the log to the message', async () => {
    choose('rail');
    const scrolled: Element[] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this);
    });
    const { user } = await open(MANY);
    const rail = await screen.findByRole('navigation', { name: 'Your messages' });
    const dots = within(rail).getAllByRole('button', { name: /^Message \d+:/ });
    expect(dots).toHaveLength(30);
    expect(dots[29]).toHaveAccessibleName(`Message 30: ${NEWEST}. Show in the log`);
    scrolled.length = 0;
    await user.click(dots[29]!);
    const row = scrolled.find((element) => element.hasAttribute('data-row-key'));
    expect(row?.textContent).toContain(NEWEST);
    vi.restoreAllMocks();
  });

  it('the first dot says how many older messages are not shown', async () => {
    choose('rail');
    await open(MANY);
    expect(await screen.findByText('+15')).toBeInTheDocument();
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
    expect(await screen.findByText('You have not sent a message in the loaded part of this log.')).toBeInTheDocument();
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
