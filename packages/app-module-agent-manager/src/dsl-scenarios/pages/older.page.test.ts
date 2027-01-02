import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

/** Mounts the page on a scenario and opens the dialog from the footer button. */
async function openDialog(id: string, options: Parameters<typeof mountPage>[1] = {}): Promise<{ page: ReturnType<typeof mountPage>; found: HTMLElement }> {
  const page = mountPage(id, options);
  await userEvent.click(await screen.findByRole('button', { name: 'Resume a past session' }));
  return { page, found: await screen.findByRole('dialog', { name: 'Resume a past session' }) };
}

const resumeButtons = (found: HTMLElement): HTMLElement[] => within(found).queryAllByRole('button', { name: /^Resume / });

describe('Resume a past session, on the real page', () => {
  it('older-loading: the read is held, the spinner stays', async () => {
    // The harness does not wait for `delayMs` (the dev server does): the read never answers here.
    const { found } = await openDialog('older-loading', { routes: { 'GET /api/modules/agent-manager/sessions/older': () => new Promise(() => undefined) } });
    expect(await within(found).findByText(/Reading the transcripts of the last 14 days/)).toBeInTheDocument();
    expect(resumeButtons(found)).toHaveLength(0);
  });

  it('older-error: the failure and its fix are shown with Retry', async () => {
    const { found } = await openDialog('older-error');
    expect(await within(found).findByText(/failed unexpectedly/)).toHaveTextContent('Retry; if it repeats');
    expect(within(found).getByRole('button', { name: 'Retry' })).toBeEnabled();
  });

  it('older-projects-missing: the folder and the variable to set are named', async () => {
    const { found } = await openDialog('older-projects-missing');
    expect(await within(found).findByText(/projects folder cannot be read/)).toHaveTextContent('AGENT_MANAGER_PROJECTS_DIR');
  });

  it('older-empty: said in words, with a longer window offered', async () => {
    const { found } = await openDialog('older-empty');
    expect(await within(found).findByText(/No past session in the last 14 days/)).toBeInTheDocument();
    await userEvent.click(within(found).getByRole('radio', { name: '30 days' }));
    expect(await within(found).findByText(/No past session in the last 30 days/)).toBeInTheDocument();
  });

  it('older-long: 200 rows, and the search narrows them', async () => {
    const { found } = await openDialog('older-long');
    await waitFor(() => expect(resumeButtons(found)).toHaveLength(200));
    await userEvent.type(within(found).getByRole('searchbox', { name: 'Search past sessions' }), 'billing');
    await waitFor(() => expect(resumeButtons(found).length).toBeLessThan(200));
    expect(resumeButtons(found).length).toBeGreaterThan(0);
  });

  it('older-cwd-missing: the chip, and Resume off for the rows that cannot be resumed', async () => {
    const { found } = await openDialog('older-cwd-missing');
    expect(await within(found).findByText('folder missing')).toBeInTheDocument();
    const buttons = resumeButtons(found);
    expect(buttons).toHaveLength(4);
    expect(buttons.filter((button) => (button as HTMLButtonElement).disabled)).toHaveLength(3);
  });

  it('older-daemon-down: rows listed, Resume off, Start the daemon offered', async () => {
    const { found } = await openDialog('older-daemon-down');
    await waitFor(() => expect(resumeButtons(found)).toHaveLength(4));
    for (const button of resumeButtons(found)) {
      expect(button).toBeDisabled();
    }
    expect(within(found).getByRole('button', { name: 'Start the daemon' })).toBeInTheDocument();
  });

  it('older-truncated: 200 of 340 is said', async () => {
    const { found } = await openDialog('older-truncated');
    expect(await within(found).findByText(/Showing 200 of 340/)).toBeInTheDocument();
  });

  it('older-registry-unreadable: both warnings, Resume stays on', async () => {
    const { found } = await openDialog('older-registry-unreadable');
    expect(await within(found).findByText(/session registry could not be read/)).toHaveTextContent('Check the permissions of ~/.claude/sessions.');
    expect(within(found).getByText(/2 project folders could not be listed/)).toBeInTheDocument();
    expect(resumeButtons(found)[0]).toBeEnabled();
  });
});
