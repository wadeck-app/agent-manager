import { describe, expect, it } from 'vitest';
import { adoptViewOf, canAdopt } from './adoptExternal.js';
import type { AdoptCheckDto } from '../shared.js';

const check = (over: Partial<AdoptCheckDto>): AdoptCheckDto => ({ id: 'x', state: 'ended', message: 'm', cwd: '/work/shop', model: 'haiku', permissionMode: 'plan', ...over });

describe('canAdopt', () => {
  it('a live discovered session only (an owned one has its own buttons, a dead one is adopted from its "not in the list" page)', () => {
    expect(canAdopt({ launchedBy: 'discovered', alive: true })).toBe(true);
    expect(canAdopt({ launchedBy: 'discovered', alive: false })).toBe(false);
    expect(canAdopt({ launchedBy: 'agent-manager', alive: true })).toBe(false);
  });
});

describe('adoptViewOf', () => {
  it('an hc terminal is ready and names the terminal, the pid, the folder, the model and the mode it resumes with', () => {
    const view = adoptViewOf(check({ state: 'hc', pid: 5001, terminal: 't7' }), { state: 'free', reasons: [] });
    expect(view).toMatchObject({ kind: 'ready', canConfirm: true, danger: false, confirmLabel: 'Adopt', reasons: [] });
    expect(view.lines.join(' ')).toMatch(/herdr-core terminal t7 \(pid 5001\)/);
    expect(view.lines.join(' ')).toMatch(/\/work\/shop with the model haiku and the permission mode plan/);
  });

  it('something runs (the row hint): red "Adopt anyway" with the reasons', () => {
    const view = adoptViewOf(check({ state: 'hc', pid: 5001, terminal: 't7' }), { state: 'busy', reasons: ['Tool Bash is running'] });
    expect(view).toMatchObject({ danger: true, confirmLabel: 'Adopt anyway', reasons: ['Tool Bash is running'] });
  });

  it('another terminal: waiting, nothing to confirm, and the way to exit it (never a kill)', () => {
    const view = adoptViewOf(check({ state: 'other-terminal', pid: 5001, hcReason: 'no herdr-core terminal runs it' }), undefined);
    expect(view).toMatchObject({ kind: 'waiting', canConfirm: false });
    expect(view.lines.join(' ')).toMatch(/never ends a process it does not own/);
    expect(view.lines.join(' ')).toMatch(/Ctrl\+C twice/);
    expect(view.lines.join(' ')).toMatch(/pid 5001/);
  });

  it('ended: ready, said in words', () => {
    expect(adoptViewOf(check({ state: 'ended' }), undefined)).toMatchObject({ kind: 'ready', canConfirm: true });
  });

  it('never claims bypassPermissions or an unknown model: it says what is used instead', () => {
    const view = adoptViewOf(check({ state: 'ended', model: undefined, permissionMode: 'bypassPermissions' }), undefined);
    expect(view.lines.join(' ')).toMatch(/Claude Code default \(the transcript names none\)/);
    expect(view.lines.join(' ')).toMatch(/default mode \(it asks in this page\)/);
  });

  it('blocked, held and owned are refusals with the reason and what to do', () => {
    expect(adoptViewOf(check({ state: 'ended', blocked: { code: 'adopt-no-conversation', reason: 'no transcript', fix: 'send a message first' } }), undefined)).toMatchObject({ kind: 'refused', canConfirm: false, lines: ['no transcript', 'send a message first'] });
    expect(adoptViewOf(check({ state: 'held', message: '2 live processes' }), undefined)).toMatchObject({ kind: 'refused', canConfirm: false });
    expect(adoptViewOf(check({ state: 'owned', message: 'already listed' }), undefined)).toMatchObject({ kind: 'refused', title: 'Already in the list' });
  });
});
