import { describe, expect, it } from 'vitest';
import { detailLine } from '#dsl-components/lists/common.js';
import { forkBlockedReason } from '../forms/forkForm.js';
import { ownedDto, ownedRow } from '#commons/situations/sessions.js';
import { switchViewOf } from '../forms/adoptSwitch.js';
import { applyOwnedDto, ownedStateChip, rowFromOwned, toolOf } from '../owned.js';

/* #189: the rows of OpenCode and Codex terminals, and what they are never offered. */

const toolRow = (over: Parameters<typeof ownedRow>[0] = {}) =>
  ownedRow({ host: 'hc', ownedState: 'unobserved', tool: 'codex', toolLink: 'waiting', toolNote: 'waiting for the first message: Codex writes its session only then', harness: 'Codex', status: 'terminal', state: 'other', registryPending: true, ...over });

describe('a row of another tool', () => {
  it('is recognised by its tool, and a Claude row is not', () => {
    expect(toolOf(toolRow())).toBe('codex');
    expect(toolOf(ownedRow())).toBeUndefined();
  });

  it('is made from the launch answer with the tool as harness, the terminal status and the link state, never "Claude Code"', () => {
    const made = rowFromOwned(ownedDto({ hostKind: 'hc', tool: 'opencode', toolLink: 'waiting', state: 'unobserved', claudeVersion: '', hcAddress: 't5', note: 'waiting for the first message' }), 1_000);
    expect(made).toMatchObject({ harness: 'OpenCode', tool: 'opencode', toolLink: 'waiting', status: 'terminal', host: 'hc', toolNote: 'waiting for the first message' });
    expect(made.activityNote).not.toMatch(/Claude Code/);
    expect(made.adoptReadiness.state).toBe('unknown');
  });

  it('keeps its link state when the daemon answers again', () => {
    const updated = applyOwnedDto(toolRow(), ownedDto({ hostKind: 'hc', tool: 'codex', state: 'unobserved', toolLink: 'linked', toolSessionId: 'abc' }));
    expect(updated).toMatchObject({ tool: 'codex', toolLink: 'linked', toolSessionId: 'abc' });
  });

  it('has no hand-over (neither Web nor Terminal), even when it looks free', () => {
    expect(switchViewOf(toolRow({ adoptReadiness: { state: 'free', reasons: [] } }))).toBeUndefined();
  });

  it('cannot be forked, and says why', () => {
    expect(forkBlockedReason(toolRow())).toMatch(/Codex/);
    expect(forkBlockedReason(toolRow())).toMatch(/Claude Code/);
  });

  it('has no "Starting..." state chip (that one waits for a Claude registry file)', () => {
    expect(ownedStateChip(toolRow())).toBeUndefined();
  });

  it('says its link state on the second line of the list, calmly, never an error before one exists', () => {
    expect(detailLine(toolRow())).toBe('Waiting for the first message (Codex)');
    expect(detailLine(toolRow({ toolLink: 'linked', toolSessionId: 'abc' }))).toBe('Codex session linked');
    expect(detailLine(toolRow({ toolLink: 'error' }))).toBe('Could not link to the Codex session: open the row for the reason');
  });
});
