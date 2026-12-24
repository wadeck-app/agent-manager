import { describe, expect, it } from 'vitest';
import { getErrorMessage } from '../errors.js';
import { LIST_TIMEOUT_MS, createMachineRunTransport, listArgv, prepareStdinText, replyArgv, resolveMachineCommand } from './machineRun.js';
import type { MachineRun, MachineRunner } from './machineRun.js';
import { RemoteError } from './remoteTransport.js';

const SESSION = 'aaaaaaaa-1111-4222-8333-444444444444';
const MESSAGE = 'bbbbbbbb-1111-4222-8333-444444444444';

interface Call {
  args: readonly string[];
  stdin?: string;
  timeoutMs: number;
}

/** A fake runner: nothing is started, every call is recorded. */
function fake(answer: (call: Call) => MachineRun | Promise<MachineRun>): { runner: MachineRunner; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    runner: {
      run: (args, options) => {
        const call: Call = { args, timeoutMs: options.timeoutMs, ...(options.stdin === undefined ? {} : { stdin: options.stdin }) };
        calls.push(call);
        return Promise.resolve(answer(call));
      },
    },
  };
}

const doc = (value: Record<string, unknown>): MachineRun => ({ code: 0, stdout: JSON.stringify(value), stderr: '' });
const ran = (stdout: string, exitCode = 0, stderr = ''): MachineRun => doc({ type: 'result', code: 'ok', exitCode, stdout, stderr, timedOut: false });
const refused = (code: string, message = ''): MachineRun => doc({ type: 'refused', code, message, exitCode: null, stdout: '', stderr: '' });
const LIST = { schema: 1, agentManagerVersion: '2026.12.1', generatedAt: 5, unreadable: 0, sessions: [{ sessionId: SESSION, name: 'shop', folder: 'shop', status: 'idle', statusGroup: 'idle', alive: true, livenessCheck: 'proc-start' }] };

describe('machine run argv (the allow-list)', () => {
  it('the list is a background read: --no-wait --no-wake, one command after --, no shell string', () => {
    expect(listArgv('mac-m2')).toEqual(['run', 'mac-m2', '--json', '--no-wait', '--no-wake', '--', 'agent-manager', 'sessions', 'list', '--json']);
  });

  it('a reply reads the text on stdin and never wakes unless the click allowed it', () => {
    const base = { sessionId: SESSION, messageId: MESSAGE, origin: 'remote-yoga6' };
    const asleep = replyArgv('mac-m2', base);
    expect(asleep).toEqual(['run', 'mac-m2', '--json', '--no-wake', '--stdin', '-', '--wait', '30s', '--', 'agent-manager', 'reply', '--json', '--session', SESSION, '--id', MESSAGE, '--origin', 'remote-yoga6']);
    expect(replyArgv('mac-m2', { ...base, allowWake: true })).toContain('--wake');
  });

  it.each(['--help', 'a b', '-x', '', 'a;b', 'a/b'])('a peer that is not a machine name (%j) never reaches the argv', (peer) => {
    expect(() => listArgv(peer)).toThrow(RemoteError);
  });

  it('a session id, a message id or an origin that could carry an option or a second command is refused', () => {
    const ok = { sessionId: SESSION, messageId: MESSAGE, origin: 'remote-x' };
    expect(() => replyArgv('p', { ...ok, sessionId: '--session x' })).toThrow(/not a Claude session id/);
    expect(() => replyArgv('p', { ...ok, messageId: 'x; rm' })).toThrow(/not a UUID/);
    expect(() => replyArgv('p', { ...ok, origin: 'a b' })).toThrow(/not a name token/);
  });
});

describe('the text on stdin', () => {
  it('CRLF becomes LF, a tab or another control character is refused with its code', () => {
    expect(prepareStdinText('a\r\nb')).toBe('a\nb');
    expect(() => prepareStdinText('a\tb')).toThrow(/U\+0009/);
    expect(() => prepareStdinText('a\u202Eb')).toThrow(/U\+202E/);
  });

  it('empty and larger than 64 KiB are refused', () => {
    expect(() => prepareStdinText('  \n')).toThrow(/empty/);
    expect(() => prepareStdinText('x'.repeat(64 * 1024 + 1))).toThrow(/64 KiB/);
  });
});

describe('list', () => {
  it('returns the validated rows', async () => {
    const { runner, calls } = fake(() => ran(JSON.stringify(LIST)));
    const payload = await createMachineRunTransport({ runner }).list('mac-m2');
    expect(payload.sessions).toHaveLength(1);
    expect(calls[0]?.timeoutMs).toBe(LIST_TIMEOUT_MS);
    expect(calls[0]?.stdin).toBeUndefined();
  });

  const failure = async (answer: MachineRun): Promise<RemoteError> => {
    const { runner } = fake(() => answer);
    return createMachineRunTransport({ runner }).list('mac-m2').then(
      () => {
        throw new Error('expected a failure');
      },
      (error: unknown) => error as RemoteError,
    );
  };

  it('not allowed: the fix is the exact manifest command for that peer', async () => {
    const error = await failure(refused('refused:not-allowed'));
    expect(error.code).toBe('not-allowed');
    expect(error.fix).toContain('agent-manager remote manifest | machine batch-allow mac-m2 --manifest - --ttl 7d');
    expect(error.fix).toContain('machine admin allow-set mac-m2');
  });

  it('a command the owner blocked has another fix (no manifest)', async () => {
    const error = await failure(refused('refused:deny-listed'));
    expect(error.code).toBe('not-allowed');
    expect(error.fix).toContain('blocked');
    expect(error.fix).not.toContain('batch-allow');
  });

  it('unreachable says wake or start, with the exact commands', async () => {
    const error = await failure(refused('unreachable', 'no route'));
    expect(error).toMatchObject({ code: 'unreachable' });
    expect(error.fix).toContain('machine wake mac-m2');
    expect(error.fix).toContain('machine ping mac-m2');
  });

  it.each([
    ['denied', 'denied'],
    ['timeout', 'timeout'],
    ['target-too-old', 'old-version'],
    ['unknown-machine', 'unknown-machine'],
    ['failed', 'remote-failed'],
  ])('machine code %s maps to %s', async (code, expected) => {
    expect((await failure(refused(code))).code).toBe(expected);
  });

  it('a peer without the verb (usage error exit 2) is an old version with the update command', async () => {
    const error = await failure(ran('', 2, "error: unknown command 'sessions'"));
    expect(error.code).toBe('old-version');
    expect(error.fix).toContain('agent-manager cli update');
  });

  it('a verb that failed on the peer keeps its own message', async () => {
    const error = await failure(ran('', 1, 'error: the Claude Code registry is missing'));
    expect(error.code).toBe('remote-failed');
    expect(getErrorMessage(error)).toContain('registry is missing');
  });

  it('a newer schema is an old version; a broken list or a non-JSON answer is bad-answer, never a half list', async () => {
    expect((await failure(ran(JSON.stringify({ ...LIST, schema: 2 })))).code).toBe('old-version');
    expect((await failure(ran(JSON.stringify({ ...LIST, sessions: [{ sessionId: 1 }] })))).code).toBe('bad-answer');
    expect((await failure(ran('not json'))).code).toBe('bad-answer');
    expect((await failure({ code: 1, stdout: '', stderr: 'boom' })).code).toBe('bad-answer');
  });
});

describe('reply', () => {
  const request = { sessionId: SESSION, messageId: MESSAGE, origin: 'remote-yoga6', text: 'hello\nworld' };
  const record = { id: MESSAGE, sessionId: SESSION, state: 'sent', transportId: 'socket', sentAt: 9, duplicate: false };

  it('sends the text on stdin only, never in argv', async () => {
    const { runner, calls } = fake(() => ran(JSON.stringify(record)));
    const result = await createMachineRunTransport({ runner }).reply('mac-m2', request);
    expect(result).toMatchObject({ id: MESSAGE, state: 'sent', transportId: 'socket' });
    expect(calls[0]?.stdin).toBe('hello\nworld');
    expect(calls[0]?.args.join(' ')).not.toContain('hello');
  });

  it('a text the stdin rule refuses fails before any call', async () => {
    const { runner, calls } = fake(() => ran('{}'));
    await expect(createMachineRunTransport({ runner }).reply('mac-m2', { ...request, text: 'a\tb' })).rejects.toMatchObject({ code: 'invalid-request' });
    expect(calls).toHaveLength(0);
  });

  it('an unreachable peer fails (no queue), and the same message id can be retried', async () => {
    let n = 0;
    const { runner, calls } = fake(() => (n++ === 0 ? refused('unreachable') : ran(JSON.stringify({ ...record, duplicate: true }))));
    const transport = createMachineRunTransport({ runner });
    await expect(transport.reply('mac-m2', request)).rejects.toMatchObject({ code: 'unreachable' });
    const retry = await transport.reply('mac-m2', request);
    expect(retry.duplicate).toBe(true);
    expect(calls.map((call) => call.args[calls[0]!.args.indexOf('--id') + 1])).toEqual([MESSAGE, MESSAGE]);
  });

  it('wake runs machine wake and fails with the wake-info fix', async () => {
    const { runner, calls } = fake(() => ({ code: 1, stdout: '', stderr: 'no answer' }));
    await expect(createMachineRunTransport({ runner }).wake('mac-m2')).rejects.toMatchObject({ code: 'unreachable' });
    expect(calls[0]?.args).toEqual(['wake', 'mac-m2', '--json']);
  });
});

describe('resolveMachineCommand', () => {
  it('the override wins; a .js file runs with this node', () => {
    expect(resolveMachineCommand({ AGENT_MANAGER_MACHINE_BIN: '/x/machine.js' }, 'win32', () => false).args).toEqual(['/x/machine.js']);
    expect(resolveMachineCommand({ AGENT_MANAGER_MACHINE_BIN: '/bin/machine' }, 'linux', () => false)).toEqual({ command: '/bin/machine', args: [] });
  });

  it('Windows: machine.cmd on the PATH is replaced by its machine.js, and a shim without it fails with the fix', () => {
    const found = resolveMachineCommand({ PATH: 'tools' }, 'win32', (path) => path.endsWith('machine.cmd') || path.endsWith('machine.js'));
    expect(found.args[0]).toMatch(/machine\.js$/);
    expect(() => resolveMachineCommand({ PATH: 'tools' }, 'win32', (path) => path.endsWith('machine.cmd'))).toThrow(expect.objectContaining({ fix: expect.stringContaining('AGENT_MANAGER_MACHINE_BIN') }));
  });
});

describe('askForSet', () => {
  it('sends the manifest on stdin with a ttl and a reason, never in argv; exit 0 returns the peer summary', async () => {
    const { runner, calls } = fake(() => ({ code: 0, stdout: 'set 1a2b3c4d5e6f: waiting', stderr: '' }));
    const result = await createMachineRunTransport({ runner }).askForSet('mac-m2');
    expect(result.summary).toContain('waiting');
    expect(calls[0]?.args).toEqual(['batch-allow', 'mac-m2', '--manifest', '-', '--ttl', '7d', '--why', 'agent-manager: list and reply', '--no-wake']);
    expect(JSON.parse(calls[0]!.stdin!)).toMatchObject({ v: 1, entries: [{ id: 'sessions-list' }, { id: 'reply' }, { id: 'version' }] });
  });

  it.each([
    [3, 'unknown-machine'],
    [255, 'unreachable'],
    [1, 'remote-failed'],
  ])('exit %s is %s with a fix', async (code, expected) => {
    const { runner } = fake(() => ({ code, stdout: '', stderr: 'cause' }));
    const error = (await createMachineRunTransport({ runner }).askForSet('mac-m2').catch((e: unknown) => e)) as RemoteError;
    expect(error.code).toBe(expected);
    expect(error.fix).not.toBe('');
  });
});
