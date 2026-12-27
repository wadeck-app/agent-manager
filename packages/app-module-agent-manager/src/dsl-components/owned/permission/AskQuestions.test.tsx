import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownedRow } from '#commons/situations/sessions.js';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { PermissionCard } from './PermissionCard.js';
import { ASK_LIMIT_TEXT } from './AskQuestions.js';
import { askQuestions } from './permissionBlocks.js';
import { stubFetch } from '../testFetch.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

const ID = '11111111-1111-4111-8111-111111111111';
const input = {
  questions: [
    { header: 'Database', question: 'Which database?', multiSelect: false, options: [{ label: 'PostgreSQL', description: 'Used by orders' }, { label: 'SQLite', description: '' }] },
    { header: 'Checks', question: 'Which checks?', multiSelect: true, options: [{ label: 'Lint', description: 'Fast' }] },
  ],
};
const row = () => ownedRow({ sessionId: ID, ownedState: 'requires_action', pendingPermissions: 1, state: 'needs-you' });
const listed = (toolInput: unknown) => ({ body: { ok: true, sessionId: ID, permissions: [{ requestId: 'req-1', toolName: 'AskUserQuestion', input: toolInput, receivedAt: 100 }] } });

describe('askQuestions', () => {
  it('reads the documented shape and refuses anything else', () => {
    expect(askQuestions(input)?.map((question) => question.question)).toEqual(['Which database?', 'Which checks?']);
    expect(askQuestions({ questions: [{ header: 'x' }] })).toBeUndefined();
    expect(askQuestions({ questions: [] })).toBeUndefined();
    expect(askQuestions('text')).toBeUndefined();
    expect(askQuestions({ questions: [{ question: 'q', options: [{ description: 'no label' }] }] })).toBeUndefined();
  });
});

describe('PermissionRequest for AskUserQuestion', () => {
  it('shows each question with its options as text, says what this page cannot do, and keeps Allow and Deny', async () => {
    stubFetch({ [`GET /owned/${ID}/permissions`]: listed(input) });
    render(<PermissionCard session={row()} />);
    const card = await screen.findByRole('region', { name: 'Permission requests' });
    expect(within(card).getByRole('heading', { name: 'The agent asks you a question' })).toBeInTheDocument();
    expect(card).toHaveTextContent('Which database?');
    expect(card).toHaveTextContent('Database');
    expect(card).toHaveTextContent('PostgreSQL - Used by orders');
    expect(card).toHaveTextContent('Several answers can be chosen.');
    expect(card).toHaveTextContent(ASK_LIMIT_TEXT);
    expect(card.querySelector('pre')).toBeNull();
    expect(screen.getByRole('button', { name: 'Deny' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Allow once' })).toBeInTheDocument();
  });

  it('opens the raw input on demand, with one expand control only', async () => {
    const wide = { questions: input.questions.concat(input.questions) };
    stubFetch({ [`GET /owned/${ID}/permissions`]: listed(wide) });
    render(<PermissionCard session={row()} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show the raw input' }));
    expect(screen.getByRole('button', { name: 'Hide the raw input' })).toHaveAttribute('aria-expanded', 'true');
    expect(document.querySelector('pre')?.textContent).toContain('"questions"');
    expect(document.querySelector('pre')?.textContent).not.toContain('Which database?');
    // One expand control, and it opens the whole raw input.
    const showAll = screen.getAllByRole('button', { name: /Show (all|more)/ });
    expect(showAll).toHaveLength(1);
    await userEvent.click(showAll[0] as HTMLElement);
    expect(document.querySelector('pre')?.textContent).toContain('"question": "Which database?"');
  });

  it('shows the JSON, whole, when the input is not the documented shape', async () => {
    stubFetch({ [`GET /owned/${ID}/permissions`]: listed({ questions: [{ header: 'no question text' }] }) });
    render(<PermissionCard session={row()} />);
    const card = await screen.findByRole('region', { name: 'Permission requests' });
    expect(within(card).getByRole('heading', { name: 'Permission request: AskUserQuestion' })).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: /Show all/ }));
    expect(card).toHaveTextContent('no question text');
  });
});
