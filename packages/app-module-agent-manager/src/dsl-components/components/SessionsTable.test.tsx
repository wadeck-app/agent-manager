import { hoverTip, liveTooltip } from '../detail/status/liveTooltip.js';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { row } from '@/commons/situations/sessions.js';
import { SessionsTable } from './SessionsTable.js';

describe('SessionsTable', () => {
  it('is a semantic table with the columns of the Table page', () => {
    render(<SessionsTable rows={[row({ displayName: 'agent-manager-owner', folder: 'agent-manager', state: 'working', status: 'busy' })]} />);
    const table = screen.getByRole('table');
    const headers = within(table).getAllByRole('columnheader').map((th) => th.textContent);
    expect(headers).toEqual(['Session', 'Folder', 'Status', 'Detail', 'Status since', 'PID', 'Harness', 'Alive']);
  });

  it('writes the state with the vocabulary and the shared chip variants of the Agents page', () => {
    const states = [
      ['needs-you', 'Needs you'],
      ['done', 'Done'],
      ['working', 'Working'],
      ['idle', 'Idle'],
      ['other', 'Other'],
      ['ended', 'Ended'],
    ] as const;
    render(<SessionsTable rows={states.map(([state]) => row({ state, displayName: `s-${state}` }))} />);
    for (const [, label] of states) {
      expect(screen.getByText(label)).not.toBeNull();
    }
    // The Status column only holds those words (the Detail column keeps the raw registry status, which is information of another kind).
    const chips = within(screen.getByRole('table')).getAllByRole('row').flatMap((line) => Array.from(line.querySelectorAll('[data-state-chip]')).map((chip) => chip.textContent));
    expect(chips).toEqual(['Needs you', 'Done', 'Working', 'Idle', 'Other', 'Ended']);
  });

  it('never colours the harness by its version: the badge is muted whatever harnessVariant says', () => {
    render(<SessionsTable rows={[row({ harness: 'Claude Code 2.1.322', harnessVariant: 'warning' }), row({ harness: 'Claude Code 2.1.325', harnessVariant: 'success' })]} />);
    for (const text of ['Claude Code 2.1.322', 'Claude Code 2.1.325']) {
      const badge = screen.getByText(text);
      expect(badge.closest('[data-variant="warning"]')).toBeNull();
      expect(badge.closest('[data-variant="success"]')).toBeNull();
    }
  });

  it('shows the session name and folder with their full text in tooltips', () => {
    render(<SessionsTable rows={[row({ displayName: 'agent-manager-owner', cwd: '/home/user/projects/agent-manager' })]} />);
    const nameCell = screen.getByRole('cell', { name: 'agent-manager-owner' });
    expect(nameCell).not.toBeNull();
    hoverTip(nameCell.querySelector('a') as HTMLElement);
    expect(liveTooltip().textContent).toContain('agent-manager-owner');
  });

  it('shows the status time without year and seconds with the full time in the tooltip', () => {
    render(<SessionsTable rows={[row({ harness: 'Claude Code 2.1.322', statusUpdatedAt: new Date(2026, 11, 5, 13, 38, 49).getTime() })]} />);
    const time = screen.getByText('12-05 13:38');
    hoverTip(time);
    expect(liveTooltip().textContent).toContain('2026-12-05 13:38:49');
  });

  it('links the name to the session on the Agents page and says what a dead session is', () => {
    const live = row({ displayName: 'a-live', sessionId: '11111111-1111-4111-8111-111111111111' });
    const dead = row({ displayName: 'a-dead', alive: false, state: 'ended' });
    render(<SessionsTable rows={[live, dead]} />);
    expect(screen.getByRole('link', { name: 'a-live' }).getAttribute('href')).toBe('/modules/agent-manager/agents?session=11111111-1111-4111-8111-111111111111');
    expect(within(screen.getByRole('row', { name: /a-dead/ })).getByText('dead')).toBeTruthy();
  });

  it('puts what the session waits for in Detail', () => {
    render(<SessionsTable rows={[row({ status: 'waiting', reason: 'permission prompt: Bash(npm test)', state: 'needs-you' })]} />);
    expect(screen.getByText('waiting: permission prompt: Bash(npm test)')).toBeTruthy();
  });

  it('says it is loading, and says when there is nothing, never an empty frame', () => {
    const { rerender } = render(<SessionsTable />);
    expect(screen.getByRole('status')).not.toBeNull();
    rerender(<SessionsTable rows={[]} />);
    expect(screen.getByText('No session to show')).toBeTruthy();
    rerender(<SessionsTable rows={[]} emptyText="No Claude Code session folder was found." />);
    expect(screen.getByText('No Claude Code session folder was found.')).toBeTruthy();
  });

  it('puts the hidden-dead sentence above the table', () => {
    render(<SessionsTable rows={[row()]} hiddenText="1 dead session is hidden; show them with the filter." />);
    const text = screen.getByText('1 dead session is hidden; show them with the filter.');
    expect(text).not.toBeNull();
  });
});
