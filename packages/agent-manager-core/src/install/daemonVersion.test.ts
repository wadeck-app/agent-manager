import { describe, expect, it } from 'vitest';
import { daemonStaleness, isDevVersion, RESTART_ADVICE, staleSentence } from './daemonVersion.js';

describe('daemonStaleness', () => {
  it('same version: not stale', () => {
    expect(daemonStaleness('2026.12.6-141-c3e6e3a4', '2026.12.6-141-c3e6e3a4')).toEqual({ stale: false });
  });

  it('different versions: stale, with both versions and the sentence', () => {
    const result = daemonStaleness('2026.12.6-129', '2026.12.6-141');
    expect(result).toEqual({ stale: true, daemonVersion: '2026.12.6-129', installedVersion: '2026.12.6-141', text: staleSentence('2026.12.6-129', '2026.12.6-141') });
  });

  it.each(['0.0.0-local', '0.0.0-dev', '0.0.0-test'])('a dev build (%s) on either side never warns', (dev) => {
    expect(daemonStaleness('2026.12.6-141', dev)).toEqual({ stale: false });
    expect(daemonStaleness(dev, '2026.12.6-141')).toEqual({ stale: false });
  });

  it('a daemon that reports no version cannot be compared: not stale', () => {
    expect(daemonStaleness(undefined, '2026.12.6-141')).toEqual({ stale: false });
    expect(daemonStaleness('', '2026.12.6-141')).toEqual({ stale: false });
  });

  it('isDevVersion', () => {
    expect(isDevVersion('0.0.0-local')).toBe(true);
    expect(isDevVersion('2026.12.6-141')).toBe(false);
  });

  it('the sentence names both versions and the restart commands', () => {
    expect(staleSentence('A', 'B')).toBe(`daemon runs A, installed B: restart it to load the new version: ${RESTART_ADVICE}`);
    expect(RESTART_ADVICE).toBe('agent-manager stop, then agent-manager start --detach (live Web sessions are closed by stop and can be resumed)');
  });
});
