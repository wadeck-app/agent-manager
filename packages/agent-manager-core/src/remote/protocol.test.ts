import { describe, expect, it } from 'vitest';
import { LIST_COMMAND, PayloadError, buildManifest, manifestCommandLine, originLabel, parseSessionsList, toRemoteRow } from './protocol.js';
import type { Session } from '../registry/session.js';

const session: Session = {
  file: '1.json',
  pid: 1,
  sessionId: 'aaaaaaaa-1111-4222-8333-444444444444',
  cwd: '/secret/work/shop',
  folder: 'shop',
  status: 'idle',
  statusGroup: 'idle',
  alive: true,
  livenessCheck: 'proc-start',
  procStart: '1',
  messagingSocketPath: '/tmp/x.sock',
};

describe('remote protocol', () => {
  it('a row carries the table fields only: no cwd, pid, socket path or procStart', () => {
    const row = toRemoteRow(session);
    expect(Object.keys(row).sort()).toEqual(['alive', 'folder', 'livenessCheck', 'sessionId', 'status', 'statusGroup']);
    expect(JSON.stringify(row)).not.toContain('secret');
  });

  it('parses what the verb prints and refuses a half document', () => {
    const doc = { schema: 1, agentManagerVersion: 'v', generatedAt: 1, unreadable: 2, sessions: [toRemoteRow(session)] };
    expect(parseSessionsList(doc)).toMatchObject({ unreadable: 2, sessions: [{ sessionId: session.sessionId }] });
    expect(() => parseSessionsList({ ...doc, schema: 9 })).toThrow(PayloadError);
    expect(() => parseSessionsList({ ...doc, sessions: [{ ...toRemoteRow(session), statusGroup: 'x' }] })).toThrow(/statusGroup/);
    expect(() => parseSessionsList('x')).toThrow(/not a JSON object/);
  });

  it('one manifest, three entries, the list text equals the argv of the call, the reply uses typed values and a stdin rule', () => {
    const manifest = buildManifest();
    expect(manifest.entries.map((entry) => entry.id)).toEqual(['sessions-list', 'reply', 'version']);
    expect(manifest.entries[0]?.text).toBe(LIST_COMMAND.join(' '));
    // `machine batch-allow --check` refuses a string here (verified 2026-12-24): the whitelist is an array of families.
    expect(manifest.entries[1]?.stdin).toEqual({ format: 'text', chars: ['utf8-text'], max: '64k' });
    expect(manifest.entries[1]?.stdin).toMatchObject({ format: 'text' });
    expect(JSON.stringify(manifest).length).toBeLessThan(64 * 1024);
  });

  it('the origin label is a name token', () => {
    expect(originLabel('Yoga 6')).toBe('remote-yoga-6');
    expect(originLabel('***')).toBe('remote-unknown');
  });

  it('the command lines name the peer', () => {
    expect(manifestCommandLine('mac-m2', 'check')).toBe('agent-manager remote manifest | machine batch-allow mac-m2 --manifest - --check');
    expect(manifestCommandLine('mac-m2', 'send')).toContain('--ttl 7d');
  });
});
