import { describe, expect, it } from 'vitest';
import { adoptViewOf, canAdopt, confirmsStop } from './adoptExternal.js';
import type { AdoptCheckDto } from '#dsl-components/shared.js';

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
    // A hand-over removes the finished terminal itself; an adoption leaves it.
    expect(view.lines.join(' ')).toMatch(/Unlike a hand-over.*removes the finished terminal itself.*stays in herdr-core.*hc rm t7/);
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
    expect(view.lines.join(' ')).toMatch(/Claude Code default model \(the transcript names none\)/);
    expect(view.lines.join(' ')).toMatch(/default permission mode \(it asks in this page\)/);
  });

  it('blocked, held and owned are refusals with the reason and what to do', () => {
    expect(adoptViewOf(check({ state: 'ended', blocked: { code: 'adopt-no-conversation', reason: 'no transcript', fix: 'send a message first' } }), undefined)).toMatchObject({ kind: 'refused', canConfirm: false, lines: ['no transcript', 'send a message first'] });
    expect(adoptViewOf(check({ state: 'held', message: '2 live processes' }), undefined)).toMatchObject({ kind: 'refused', canConfirm: false });
    expect(adoptViewOf(check({ state: 'owned', message: 'already listed' }), undefined)).toMatchObject({ kind: 'refused', title: 'Already in the list' });
  });
});

describe('adoptViewOf: the danger action of a process in another terminal (slice B)', () => {
  const kill = { available: true, processName: 'claude', startedAt: '2026-11-15T14:13:27.326Z', confirmWith: ['0c9d2a5e', '5001'] };

  it('offers it with what is ended, what is lost, and the words that confirm', () => {
    const view = adoptViewOf(check({ state: 'other-terminal', pid: 5001, kill }), undefined);
    expect(view).toMatchObject({ kind: 'waiting', canConfirm: false, stop: { label: 'Stop this process and adopt', available: true, words: ['0c9d2a5e', '5001'], fieldLabel: 'Type 0c9d2a5e or 5001 to confirm' } });
    expect(view.stop?.lines.join(' ')).toMatch(/every process it started/);
    expect(view.stop?.lines.join(' ')).toMatch(/cut half-way or keep running unseen/);
    expect(view.lines.join(' ')).toMatch(/Ctrl\+C twice/);
  });

  it('carries the reason when the identity is not proved, and says so when the daemon reports nothing', () => {
    expect(adoptViewOf(check({ state: 'other-terminal', pid: 5001, kill: { available: false, reason: 'the pid was reused', confirmWith: [] } }), undefined).stop).toMatchObject({ available: false, reason: 'the pid was reused' });
    expect(adoptViewOf(check({ state: 'other-terminal', pid: 5001 }), undefined).stop).toMatchObject({ available: false, reason: expect.stringContaining('update agent-manager') });
  });

  it('only a process in another terminal has it', () => {
    expect(adoptViewOf(check({ state: 'hc', pid: 5001, terminal: 't7' }), undefined).stop).toBeUndefined();
    expect(adoptViewOf(check({ state: 'ended' }), undefined).stop).toBeUndefined();
  });
});

describe('confirmsStop', () => {
  it('one of the words, without case or surrounding spaces; never an empty text or a part of a word', () => {
    const words = ['0c9d2a5e', '5001'];
    expect(confirmsStop('0c9d2a5e', words)).toBe(true);
    expect(confirmsStop('  0C9D2A5E ', words)).toBe(true);
    expect(confirmsStop('5001', words)).toBe(true);
    expect(confirmsStop('', words)).toBe(false);
    expect(confirmsStop('0c9d', words)).toBe(false);
    expect(confirmsStop('5001', [])).toBe(false);
  });
});

describe('adoptViewOf: a bg session of the supervisor (research/adopt-bg.md)', () => {
  it('ready: says claude stop <job>, keeps the job in the list, offers no kill and no typed confirmation', () => {
    const view = adoptViewOf(check({ state: 'bg', pid: 20396, bg: { jobId: '1fda03b0' } }), undefined);
    expect(view).toMatchObject({ kind: 'ready', canConfirm: true, confirmLabel: 'Adopt', danger: false });
    expect(view.stop).toBeUndefined();
    expect(view.lines.join(' ')).toMatch(/claude stop 1fda03b0/);
    expect(view.lines.join(' ')).toMatch(/claude rm 1fda03b0/);
  });

  it('something runs (the row hint): red "Adopt anyway" with the reasons', () => {
    const view = adoptViewOf(check({ state: 'bg', pid: 20396, bg: { jobId: '1fda03b0' } }), { state: 'busy', reasons: ['Tool Bash is running'] });
    expect(view).toMatchObject({ danger: true, confirmLabel: 'Adopt anyway', reasons: ['Tool Bash is running'] });
  });

  it('a job the supervisor does not list is a refusal with the reason and the way out (never a pid kill)', () => {
    const view = adoptViewOf(check({ state: 'bg', pid: 20396, bg: { reason: 'claude agents does not list a live job for it' } }), undefined);
    expect(view).toMatchObject({ kind: 'refused', canConfirm: false });
    expect(view.stop).toBeUndefined();
    expect(view.lines.join(' ')).toMatch(/does not list a live job for it/);
    expect(view.lines.join(' ')).toMatch(/does not end a supervisor process by pid/);
  });
});
