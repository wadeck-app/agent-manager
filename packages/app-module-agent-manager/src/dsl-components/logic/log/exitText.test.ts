import { describe, expect, it } from 'vitest';
import type { OwnedExitDto } from '#dsl-components/shared.js';
import { endedBannerText } from './exitText.js';

const exit = (over: Partial<OwnedExitDto> = {}): OwnedExitDto => ({ cause: 'closed', code: 0, signal: null, by: 'self', stderrTail: '', at: 1, ...over });

describe('endedBannerText: why an owned session ended, in plain words', () => {
  it('by the daemon shutdown: says the daemon was stopped, nothing is lost, Resume brings the conversation back', () => {
    const text = endedBannerText(exit({ by: 'daemon-shutdown' }), true);
    expect(text).toBe('The agent-manager daemon was stopped, which closed this session. Nothing is lost: Resume brings the conversation back.');
  });

  it('by the user: says you stopped it', () => {
    expect(endedBannerText(exit({ by: 'user', cause: 'closed' }), true)).toBe('You stopped this session. Nothing is lost: Resume brings the conversation back.');
    expect(endedBannerText(exit({ by: 'user', cause: 'killed', code: null, signal: 'SIGKILL' }), true)).toMatch(/^You stopped this session\./);
  });

  it('by itself, crashed: keeps the cause and the exit code', () => {
    expect(endedBannerText(exit({ cause: 'crashed', code: 1 }), true)).toBe('The claude process crashed (exit code 1). Nothing is lost: Resume brings the conversation back.');
  });

  it('by itself, ended with a signal and no code: names the signal', () => {
    expect(endedBannerText(exit({ cause: 'crashed', code: null, signal: 'SIGSEGV' }), true)).toMatch(/^The claude process crashed \(signal SIGSEGV\)\./);
  });

  it('by itself, exited or closed with code 0: finished on its own', () => {
    expect(endedBannerText(exit({ cause: 'exited', code: 0 }), true)).toMatch(/^The claude process ended on its own \(exit code 0\)\./);
    expect(endedBannerText(exit({ cause: 'closed', code: 0 }), true)).toMatch(/^The claude process ended on its own \(exit code 0\)\./);
  });

  it('by itself, killed or spawn-failed: says so', () => {
    expect(endedBannerText(exit({ cause: 'killed', code: null, signal: 'SIGTERM' }), true)).toMatch(/^The claude process was killed \(signal SIGTERM\)\./);
    expect(endedBannerText(exit({ cause: 'spawn-failed', code: null }), true)).toMatch(/^The claude process could not be started\./);
  });

  it('an unknown cause is shown raw, never hidden', () => {
    expect(endedBannerText(exit({ cause: 'weird', code: 3 }), true)).toMatch(/^The claude process ended \(weird, exit code 3\)\./);
  });

  it('not resumable: honest "cannot be resumed" instead of the Resume promise', () => {
    const text = endedBannerText(exit({ by: 'daemon-shutdown' }), false);
    expect(text).toBe('The agent-manager daemon was stopped, which closed this session. It cannot be resumed from here.');
    expect(text).not.toMatch(/Nothing is lost/);
  });

  it('never uses the raw state words as a subject', () => {
    for (const by of ['self', 'user', 'daemon-shutdown'] as const) {
      expect(endedBannerText(exit({ by }), true)).not.toMatch(/\b(exited|interrupted)\b/i);
    }
  });
});
