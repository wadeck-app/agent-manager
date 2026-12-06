import type { ReplyTransport } from '@wadeck-app/agent-manager-core/reply';
import { afterEach, describe, expect, it } from 'vitest';
import type { HcApproval } from '@wadeck-app/agent-manager-core/reply';
import { SENSITIVE_ROUTES } from '../commons/routeClasses.js';
import { useSandbox } from './apiFixtures.js';
import { createDaemonApi } from './daemon/daemonApi.js';
import { ownedView, startFakeDaemon } from './daemon/fakeDaemon.js';
import type { FakeDaemon } from './daemon/fakeDaemon.js';
import { makeModule } from './testKit.js';

/*
 * #189 slice 1 (T-29, D58, D59) at the module: OpenCode and Codex terminals are rows made from the daemon's record (no registry file), carry the tool and the
 * link state, are never offered the Claude-only actions, and a launch with a tool goes through the one sensitive launch route.
 */

const box = useSandbox();
const TOOL_ID = '00000000-0000-4000-8000-0000000007a1';
const LINKED_ID = '00000000-0000-4000-8000-0000000007a2';

let daemon: FakeDaemon | undefined;
afterEach(async () => {
  await daemon?.stop();
  daemon = undefined;
});

/** An approval that records what it is asked: it must never be asked for a terminal of another tool. */
function spyApproval(): HcApproval & { asked: string[] } {
  const asked: string[] = [];
  return {
    asked,
    read: (session) => {
      asked.push(`read ${session.sessionId}`);
      return Promise.reject(new Error('the approval must not be reached for another tool'));
    },
    decide: (session) => {
      asked.push(`decide ${session.sessionId}`);
      return Promise.reject(new Error('the approval must not be reached for another tool'));
    },
  };
}

async function scene() {
  daemon = await startFakeDaemon(box.config);
  daemon.sessions = [
    ownedView({ id: TOOL_ID, hostKind: 'hc', tool: 'codex', hcAddress: 't5', state: 'unobserved', toolLink: 'waiting', claudeVersion: '', pid: undefined, name: 'codex-a', cwd: '/work/shop', note: 'waiting for the first message: Codex writes its session only then' }),
    ownedView({ id: LINKED_ID, hostKind: 'hc', tool: 'opencode', hcAddress: 't6', state: 'unobserved', toolLink: 'linked', toolSessionId: 'ses_abc', claudeVersion: '', pid: undefined, name: 'oc-b', cwd: '/work/shop' }),
  ];
  const approval = spyApproval();
  const module_ = makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }), hcApproval: approval } });
  return { module_, approval };
}

describe('rows of OpenCode and Codex terminals', () => {
  it('are listed from the record alone, with the tool as harness, the link state, no pending permission and the daemon sentence as the activity note', async () => {
    const { module_ } = await scene();
    const { body } = await module_.call('GET', '/sessions');
    const waiting = body.sessions.find((row: { sessionId: string }) => row.sessionId === TOOL_ID);
    expect(waiting).toMatchObject({ launchedBy: 'agent-manager', host: 'hc', tool: 'codex', toolLink: 'waiting', harness: 'Codex', harnessVariant: 'default', alive: true, status: 'terminal', state: 'other', pendingPermissions: 0, displayName: 'codex-a', lastActivity: '' });
    expect(waiting.activityNote).toMatch(/waiting for the first message/);
    expect(waiting.version).toBeUndefined();
    const linked = body.sessions.find((row: { sessionId: string }) => row.sessionId === LINKED_ID);
    expect(linked).toMatchObject({ tool: 'opencode', toolLink: 'linked', toolSessionId: 'ses_abc', harness: 'OpenCode' });
  });

  it('a Claude row has no tool field', async () => {
    const { module_ } = await scene();
    daemon!.sessions.push(ownedView({ id: '00000000-0000-4000-8000-0000000007a3', hostKind: 'hc', state: 'unobserved' }));
    const { body } = await module_.call('GET', '/sessions');
    expect(body.sessions.find((row: { sessionId: string }) => row.sessionId === '00000000-0000-4000-8000-0000000007a3')).not.toHaveProperty('tool');
  });
});

describe('POST /owned/launch with a tool', () => {
  it('passes the tool to the daemon through the one sensitive launch route (no new route)', async () => {
    const { module_ } = await scene();
    expect(SENSITIVE_ROUTES).toContain('POST /owned/launch');
    expect(module_.registered.find((route) => route.key === 'POST /owned/launch')?.effect).toBe('sensitive');
    const { status, body } = await module_.call('POST', '/owned/launch', { body: { hostKind: 'hc', tool: 'codex', cwd: process.cwd(), permissionMode: 'read-only' } });
    expect(status).toBe(200);
    expect(body.session).toMatchObject({ tool: 'codex', hostKind: 'hc', toolLink: 'waiting' });
  });

  it.each([
    ['an unknown tool', { hostKind: 'hc', tool: 'gemini' }, 'invalid-tool'],
    ['a program path', { hostKind: 'hc', tool: '/x/codex' }, 'invalid-tool'],
    ['another host', { hostKind: 'stream-json', tool: 'opencode' }, 'tool-host-unsupported'],
    ['a bypass sandbox', { hostKind: 'hc', tool: 'codex', permissionMode: 'danger-full-access' }, 'invalid-permission-mode'],
    ['a bypass field', { hostKind: 'hc', tool: 'codex', auto: true }, 'unknown-field'],
  ])('refuses %s with a 400 and a fix before the daemon is asked', async (_name, request, code) => {
    const { module_ } = await scene();
    const before = daemon!.sessions.length;
    const { status, body } = await module_.call('POST', '/owned/launch', { body: { ...request, cwd: process.cwd() } });
    expect(status).toBe(400);
    expect(body.error.code).toBe(code);
    expect(daemon!.sessions).toHaveLength(before);
  });
});

describe('what a terminal of another tool is not offered', () => {
  it('fork is refused with a message naming the tool', async () => {
    const { module_ } = await scene();
    const { status, body } = await module_.call('POST', '/owned/fork', { body: { sourceSessionId: TOOL_ID } });
    expect(status).toBe(409);
    expect(body.error).toMatchObject({ code: 'tool-not-claude' });
    expect(body.error).toMatchObject({ message: expect.stringContaining('Codex') });
  });

  it('the permission dialog is never read nor answered: the approval is not reached', async () => {
    const { module_, approval } = await scene();
    const read = await module_.call('GET', `/sessions/${TOOL_ID}/hc-permission`);
    expect(read.body).toMatchObject({ ok: false, error: { code: 'tool-not-claude' } });
    const decided = await module_.call('POST', `/sessions/${TOOL_ID}/hc-permission`, { body: { decision: 'allow', promptId: '0123456789abcdef' } });
    expect(decided.status).toBe(409);
    expect(decided.body.error.code).toBe('tool-not-claude');
    expect(approval.asked).toEqual([]);
  });
});

describe('replies to a terminal of another tool', () => {
  /** The `hc` transport of this test: records the session it is given (the real one would type into a terminal). */
  function fakeHc(): ReplyTransport & { sent: { address: string | undefined; text: string }[] } {
    const sent: { address: string | undefined; text: string }[] = [];
    return {
      id: 'hc',
      kind: 'direct',
      deliveredAs: 'typed',
      sent,
      describe: () => 'fake hc',
      probe: (session) => Promise.resolve({ available: session.hcTerminal !== undefined, reason: 'fake', fix: '', details: {} }),
      send: (session, message) => {
        sent.push({ address: session.hcTerminal?.address, text: message.text });
        return Promise.resolve({ accepted: true, detail: 'typed into t5; delivery cannot be confirmed for codex', sentAt: Date.now() });
      },
    };
  }

  it('use the hc transport by default and give it the terminal of the record', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.sessions = [ownedView({ id: TOOL_ID, hostKind: 'hc', tool: 'codex', hcAddress: 't5', state: 'unobserved', toolLink: 'waiting', claudeVersion: '', pid: undefined })];
    const hc = fakeHc();
    const module_ = makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }), transports: [hc] } });
    const answer = await module_.call('POST', `/sessions/${TOOL_ID}/reply`, { body: { text: 'continue' } });
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ ok: true, transportId: 'hc' });
    expect(hc.sent.map((entry) => entry.address)).toEqual(['t5']);
  });

  it('never show a reply as seen or confirmed (the composer words `sent`, not `delivered`): the status says it was typed and that the delivery cannot be confirmed', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.sessions = [ownedView({ id: TOOL_ID, hostKind: 'hc', tool: 'codex', hcAddress: 't5', state: 'unobserved', toolLink: 'waiting', claudeVersion: '', pid: undefined })];
    const module_ = makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }), transports: [fakeHc()] } });
    const answer = await module_.call('POST', `/sessions/${TOOL_ID}/reply`, { body: { text: 'continue' } });
    // Words of the composer: `delivered` = "sent", `seen` = "delivered" (the agent took it): never claimed here.
    expect(answer.body.deliveryUi).not.toBe('seen');
    expect(answer.body.deliveryState).not.toBe('confirmed');
    const status = await module_.call('GET', `/sessions/${TOOL_ID}/reply/status`);
    const [message] = status.body.messages;
    expect(message.state).toBe('sent');
    expect(message.ui).not.toBe('seen');
    expect(message.reason).toMatch(/cannot be confirmed/);
    expect(message.hint).toMatch(/terminal/);
    // No "transcript not found" warning: these tools have none this module reads, and the row says so once.
    expect(JSON.stringify(status.body.warnings ?? [])).not.toMatch(/transcript/);
  });
});

describe('the log of a terminal of another tool', () => {
  it('is empty with a calm sentence that says why (no transcript of these tools is read), never "No transcript yet" or an error', async () => {
    const { module_ } = await scene();
    const { status, body } = await module_.call('GET', `/sessions/${TOOL_ID}/log`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, entries: [] });
    expect(body.note).toMatch(/Codex/);
    expect(body.note).toMatch(/terminal/);
    expect(body.note).not.toMatch(/^No transcript yet/);
  });
});
