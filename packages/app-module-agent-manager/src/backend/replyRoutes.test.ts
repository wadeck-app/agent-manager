import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { wireMsgId, type ReplyMessage, type ReplyTransport } from '@wadeck-app/agent-manager-core/reply';
import { describe, expect, it } from 'vitest';
import { ID, deadPid, putSession, transcriptFile, useSandbox, userLine, writeLines } from './apiFixtures.js';
import { makeModule } from './testKit.js';

const box = useSandbox();

interface FakeTransport extends ReplyTransport {
  sent: ReplyMessage[];
}

/** A transport of this test process: it records the messages, nothing is sent anywhere. */
function fakeTransport(over: { id?: string; available?: boolean } = {}): FakeTransport {
  const sent: ReplyMessage[] = [];
  return {
    id: over.id ?? 'socket',
    kind: 'direct',
    deliveredAs: over.id === 'hc' ? 'typed' : 'peer',
    sent,
    describe: () => 'fake transport of the tests',
    probe: () =>
      Promise.resolve(
        over.available === false
          ? { available: false, reason: 'the fake is switched off', fix: 'switch it on', details: {} }
          : { available: true, reason: 'the fake is on', fix: '', details: { warnings: ['a warning of the probe'] } },
      ),
    send: (_session, message) => {
      sent.push(message);
      return Promise.resolve({ accepted: true, detail: 'recorded', sentAt: Date.now() });
    },
  };
}

// null: the real transports of the module (the socket one). The session of these tests has no socket path, so it can never connect.
const module_ = (transport: ReplyTransport | null = fakeTransport()) => makeModule({ dataDir: box.data, options: transport === null ? {} : { transports: [transport] } });

/** A tiny valid PNG: the signature and padding. */
const png = (size = 64): string => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(size - 8, 7)]).toString('base64');

describe('POST /sessions/:sessionId/reply', () => {
  it('sends through the transport as typed (replyMarker none by default), and answers the delivery state', async () => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport();
    const { status, body } = await module_(transport).call('POST', `/sessions/${id}/reply`, { body: { text: 'please continue' } });
    expect(status).toBe(200);
    expect(body).toEqual({ ok: true, deliveryState: 'sent', deliveryUi: 'delivered', transportId: 'socket', deliveredAs: 'peer', handle: '', messageId: expect.any(String), duplicate: false, auditWarning: '', imagesSaved: 0 });
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0]!.text).toBe('please continue');
    expect(transport.sent[0]).toMatchObject({ priority: 'next', origin: 'web', imagePaths: [] });
  });

  it('the same messageId never sends twice (a retry is safe)', async () => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport();
    const { call } = module_(transport);
    const first = await call('POST', `/sessions/${id}/reply`, { body: { text: 'once', messageId: 'retry-1' } });
    const second = await call('POST', `/sessions/${id}/reply`, { body: { text: 'once', messageId: 'retry-1' } });
    expect(first.body).toMatchObject({ ok: true, duplicate: false, messageId: 'retry-1' });
    expect(second.body).toMatchObject({ ok: true, duplicate: true, messageId: 'retry-1' });
    expect(transport.sent).toHaveLength(1);
  });

  it('saves an image on disk and sends only its path, never the bytes', async () => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport();
    const data = png(128);
    const answer = await module_(transport).call('POST', `/sessions/${id}/reply`, { body: { text: 'look', images: [{ name: 'shot.png', mime: 'image/png', dataBase64: data }] } });
    expect(answer.body).toMatchObject({ ok: true, imagesSaved: 1 });
    const message = transport.sent[0]!;
    expect(message.imagePaths).toHaveLength(1);
    expect(message.imagePaths[0]!.startsWith(join(box.config, 'uploads'))).toBe(true);
    expect(existsSync(message.imagePaths[0]!)).toBe(true);
    expect(message.text).toContain(message.imagePaths[0]);
    expect(message.text).not.toContain(data);
  });

  it('a file that is not an image is a 400 with the fix, and nothing is sent or left on disk', async () => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport();
    const answer = await module_(transport).call('POST', `/sessions/${id}/reply`, { body: { text: 'x', images: [{ name: 'a.png', mime: 'image/png', dataBase64: Buffer.from('hello world, not an image').toString('base64') }] } });
    expect(answer).toMatchObject({ status: 400, body: { ok: false, error: { code: 'unsupported-image', hint: expect.stringContaining('png, jpeg, gif or webp') } } });
    expect(transport.sent).toEqual([]);
  });

  it('an image over the cap is a 400 whose hint says the 1 MiB body limit', async () => {
    const id = putSession(box, process.pid);
    const answer = await module_().call('POST', `/sessions/${id}/reply`, { body: { text: 'x', images: [{ name: 'big.png', mime: 'image/png', dataBase64: png(800 * 1024) }] } });
    expect(answer).toMatchObject({ status: 400, body: { ok: false, error: { code: 'upload-too-large' } } });
    expect(answer.body.error.hint).toContain('1 MiB');
  });

  it('priority now needs the confirmation of the user', async () => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport();
    const { call } = module_(transport);
    const refused = await call('POST', `/sessions/${id}/reply`, { body: { text: 'stop', priority: 'now' } });
    expect(refused).toMatchObject({ status: 400, body: { ok: false, error: { code: 'confirm-now-required', hint: expect.stringContaining('confirmNow') } } });
    expect(transport.sent).toEqual([]);
    const accepted = await call('POST', `/sessions/${id}/reply`, { body: { text: 'stop', priority: 'now', confirmNow: true } });
    expect(accepted.body.ok).toBe(true);
    expect(transport.sent[0]!.priority).toBe('now');
  });

  it.each([
    ['no body', undefined, /JSON object/],
    ['an array', ['x'], /JSON object/],
    ['no text', {}, /'text' must be a string/],
    ['a numeric text', { text: 4 }, /'text' must be a string/],
    ['an unknown field', { text: 'x', extra: 1 }, /Unknown field/],
    ['too many images', { text: 'x', images: [1, 2, 3, 4, 5] }, /at most 4 images/],
    ['an image that is not an object', { text: 'x', images: ['a'] }, /images\[0\] must be an object/],
    ['an image without data', { text: 'x', images: [{ name: 'a', mime: 'image/png' }] }, /needs the text fields/],
    ['a bad priority', { text: 'x', priority: 'later' }, /priority/],
    ['a non boolean confirmNow', { text: 'x', confirmNow: 'yes' }, /confirmNow/],
  ])('refuses %s with a 400 that says what to send', async (_label, body, message) => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport();
    const answer = await module_(transport).call('POST', `/sessions/${id}/reply`, { body });
    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'bad-request', hint: expect.any(String) } });
    expect(answer.body.error['message']).toMatch(message);
    expect(transport.sent).toEqual([]);
  });

  it('an empty reply is refused', async () => {
    const id = putSession(box, process.pid);
    const answer = await module_().call('POST', `/sessions/${id}/reply`, { body: { text: '  ' } });
    expect(answer).toMatchObject({ status: 400, body: { error: { code: 'empty-reply' } } });
  });

  it('an unknown session is a 404 and a dead one a 409, both with a hint', async () => {
    putSession(box, process.pid);
    const dead = deadPid();
    const deadId = putSession(box, dead);
    const { call } = module_();
    const unknown = await call('POST', `/sessions/${ID(999_999)}/reply`, { body: { text: 'x' } });
    expect(unknown).toMatchObject({ status: 404, body: { ok: false, error: { code: 'unknown-session', hint: expect.any(String) } } });
    const ended = await call('POST', `/sessions/${deadId}/reply`, { body: { text: 'x' } });
    expect(ended).toMatchObject({ status: 409, body: { ok: false, error: { code: 'session-dead', hint: expect.any(String) } } });
    const unsafe = await call('POST', `/sessions/${encodeURIComponent('../x')}/reply`, { body: { text: 'x' } });
    expect(unsafe.status).toBe(404);
  });

  it('an unavailable transport is an error with the reason and the fix, nothing is sent', async () => {
    const id = putSession(box, process.pid);
    const transport = fakeTransport({ available: false });
    const answer = await module_(transport).call('POST', `/sessions/${id}/reply`, { body: { text: 'x' } });
    expect(answer).toMatchObject({ status: 502, body: { ok: false, error: { code: 'transport-unavailable', message: expect.stringContaining('the fake is switched off'), hint: 'switch it on' } } });
    expect(transport.sent).toEqual([]);
  });

  it('the real socket transport of a session without a socket is an explicit error, and never connects', async () => {
    const id = putSession(box, process.pid);
    const answer = await module_(null).call('POST', `/sessions/${id}/reply`, { body: { text: 'x' } });
    expect(answer.status).toBe(502);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'transport-unavailable', hint: expect.any(String) } });
    expect(answer.body.error.hint.length).toBeGreaterThan(10);
  });

  it('a transports.json that names a transport the module does not offer is an explicit error with the choices', async () => {
    const id = putSession(box, process.pid);
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'herdr' }));
    const answer = await module_().call('POST', `/sessions/${id}/reply`, { body: { text: 'x' } });
    expect(answer).toMatchObject({ status: 502, body: { ok: false, error: { code: 'unknown-transport', message: expect.stringContaining('socket') } } });
  });

  it('writes an audit record of every send', async () => {
    const id = putSession(box, process.pid);
    await module_().call('POST', `/sessions/${id}/reply`, { body: { text: 'audited' } });
    const files = readdirSync(join(box.config, 'audit'));
    expect(files).toHaveLength(1);
    expect(readFileSync(join(box.config, 'audit', files[0]!), 'utf8')).toContain('audited');
  });
});

describe('GET /sessions/:sessionId/reply/status', () => {
  const statusOf = (id: string, m = module_()) => m.call('GET', `/sessions/${id}/reply/status`);

  it('lists the transports with their availability, the selection and the limits', async () => {
    const id = putSession(box, process.pid);
    const { status, body } = await statusOf(id);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      sessionId: id,
      sessionAlive: true,
      selectedFrom: 'default',
      messages: [],
      warnings: [],
      limits: { maxTextChars: 20000, maxImages: 4, maxImageBytes: 700 * 1024, maxBodyBytes: 1024 * 1024 },
      transports: [{ transportId: 'socket', kind: 'direct', available: true, reason: 'the fake is on', fix: '', warnings: ['a warning of the probe'], selected: true, isDefault: true, sessionOverride: false, deliveredAs: 'peer', deliveredAsText: 'peer message (wrapped by Claude Code)' }],
    });
  });

  it('says why a transport is not available, with the fix', async () => {
    const id = putSession(box, process.pid);
    const { body } = await statusOf(id, module_(fakeTransport({ available: false })));
    expect(body.transports[0]).toMatchObject({ available: false, reason: 'the fake is switched off', fix: 'switch it on' });
  });

  it('shows where the selection comes from: a file, or a session override', async () => {
    const id = putSession(box, process.pid);
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'socket' }));
    expect((await statusOf(id)).body.selectedFrom).toBe('transports.json');
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'socket', perSession: { [id]: 'socket' } }));
    expect((await statusOf(id)).body.selectedFrom).toBe('transports.json (session override)');
  });

  it('a transports.json that names an unknown transport is a warning, not a silent switch', async () => {
    const id = putSession(box, process.pid);
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'herdr' }));
    const { body } = await statusOf(id);
    expect(body.ok).toBe(true);
    expect(body.transports.some((t: { selected: boolean }) => t.selected)).toBe(false);
    expect(body.warnings.join(' ')).toContain("'herdr'");
  });

  it('a corrupt transports.json is an inline error naming the file and what to do', async () => {
    const id = putSession(box, process.pid);
    writeFileSync(join(box.config, 'transports.json'), '{nope');
    const { status, body } = await statusOf(id);
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: false, error: { code: 'transports-invalid', message: expect.stringContaining('transports.json'), hint: expect.stringContaining('delete it') } });
  });

  it('warns that the delivery options of config.yml are not read yet', async () => {
    const id = putSession(box, process.pid);
    writeFileSync(join(box.config, 'config.yml'), 'hintAfter: 30s\n');
    expect((await statusOf(id)).body.warnings.join(' ')).toContain('does not read them yet');
  });

  it('an unknown session is a 404 with a hint', async () => {
    putSession(box, process.pid);
    const answer = await statusOf(ID(999_999));
    expect(answer).toMatchObject({ status: 404, body: { ok: false, error: { code: 'unknown-session', hint: expect.any(String) } } });
  });

  it('follows a reply from sent to seen by the agent, with the transcript as the proof', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    writeLines(file, [userLine(1, 'earlier')]);
    const m = module_();
    const sent = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hello agent', images: [{ name: 'a.png', mime: 'image/png', dataBase64: png() }] } });
    const messageId = sent.body.messageId as string;

    const before = (await statusOf(id, m)).body.messages;
    expect(before).toEqual([expect.objectContaining({ messageId, text: 'hello agent', imageCount: 1, transportId: 'socket', priority: 'next', state: 'sent', ui: 'delivered' })]);

    // the session wrote the message as a user line carrying the origin marker
    writeLines(file, [userLine(Math.floor(Date.now() / 1000) - 1_760_000_000 + 10_000_000, `[web reply via agent-manager #${messageId}]\nhello agent`)], true);
    const after = (await statusOf(id, m)).body.messages;
    expect(after[0]).toMatchObject({ messageId, state: 'confirmed', ui: 'seen' });
  });

  it('a send that failed is listed as failed with the reason', async () => {
    const id = putSession(box, process.pid);
    const m = module_(fakeTransport({ available: false }));
    await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'nope' } });
    const { messages } = (await statusOf(id, m)).body;
    expect(messages).toEqual([expect.objectContaining({ text: 'nope', state: 'failed', ui: 'failed', reason: expect.stringContaining('the fake is switched off') })]);
  });

  it('lists at most the last 10 replies of this session, newest first', async () => {
    const id = putSession(box, process.pid);
    const m = module_();
    for (let i = 0; i < 12; i += 1) {
      await m.call('POST', `/sessions/${id}/reply`, { body: { text: `m${i}` } });
    }
    const { messages } = (await statusOf(id, m)).body;
    expect(messages).toHaveLength(10);
    expect(messages[0].text).toBe('m11');
  });
});

describe('transport switching routes', () => {
  const both = (): FakeTransport[] => [fakeTransport({ id: 'socket' }), fakeTransport({ id: 'hc' })];
  const withBoth = () => makeModule({ dataDir: box.data, options: { transports: both() } });
  const config = (): unknown => JSON.parse(readFileSync(join(box.config, 'transports.json'), 'utf8'));

  it('a plain status probes only the selected transport; ?probe=all probes every one (the menu)', async () => {
    const id = putSession(box, process.pid);
    let probes = 0;
    const counting = fakeTransport({ id: 'hc' });
    const probe = counting.probe.bind(counting);
    counting.probe = (...args) => {
      probes += 1;
      return probe(...args);
    };
    const m = makeModule({ dataDir: box.data, options: { transports: [fakeTransport({ id: 'socket' }), counting] } });
    const plain = (await m.call('GET', `/sessions/${id}/reply/status`)).body;
    expect(plain.transports.map((entry: { transportId: string; probed: boolean }) => [entry.transportId, entry.probed])).toEqual([['socket', true], ['hc', false]]);
    expect(probes).toBe(0);
    const all = (await m.call('GET', `/sessions/${id}/reply/status?probe=all`)).body;
    expect(all.transports.every((entry: { probed: boolean }) => entry.probed)).toBe(true);
    expect(probes).toBe(1);
  });

  it('the status lists both transports with how each delivers, the default and the override', async () => {
    const id = putSession(box, process.pid);
    const body = (await withBoth().call('GET', `/sessions/${id}/reply/status`)).body;
    expect(body.selectedTransportId).toBe('socket');
    expect(body.sessionOverrideTransportId).toBeNull();
    expect(body.transports.map((entry: { transportId: string; deliveredAsText: string }) => [entry.transportId, entry.deliveredAsText])).toEqual([
      ['socket', 'peer message (wrapped by Claude Code)'],
      ['hc', 'typed prompt (as the user)'],
    ]);
  });

  it('PUT session transport selects hc for this session only, and null clears it', async () => {
    const id = putSession(box, process.pid);
    const m = withBoth();
    const set = await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { transportId: 'hc' } });
    expect(set).toMatchObject({ status: 200, body: { ok: true, sessionId: id, selectedTransportId: 'hc', sessionOverrideTransportId: 'hc', defaultTransportId: 'socket' } });
    expect(config()).toEqual({ default: 'socket', perSession: { [id]: 'hc' } });
    const status = (await m.call('GET', `/sessions/${id}/reply/status`)).body;
    expect(status).toMatchObject({ selectedTransportId: 'hc', selectedFrom: 'transports.json (session override)' });
    expect(status.transports.find((entry: { transportId: string }) => entry.transportId === 'hc')).toMatchObject({ selected: true, sessionOverride: true, isDefault: false });
    const cleared = await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { transportId: null } });
    expect(cleared.body).toMatchObject({ ok: true, selectedTransportId: 'socket', sessionOverrideTransportId: null });
    expect(config()).toEqual({ default: 'socket', perSession: {} });
  });

  it('a reply then goes through the selected transport, and never through another one', async () => {
    const id = putSession(box, process.pid);
    const [socket, hc] = both() as [FakeTransport, FakeTransport];
    const m = makeModule({ dataDir: box.data, options: { transports: [socket, hc] } });
    await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { transportId: 'hc' } });
    const answer = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hello' } });
    expect(answer.body).toMatchObject({ ok: true, transportId: 'hc', deliveredAs: 'typed' });
    expect(hc.sent).toHaveLength(1);
    expect(socket.sent).toHaveLength(0);
  });

  it('a selected transport that cannot deliver fails with its reason: no fallback to the other one', async () => {
    const id = putSession(box, process.pid);
    const socket = fakeTransport({ id: 'socket' });
    const hc = fakeTransport({ id: 'hc', available: false });
    const m = makeModule({ dataDir: box.data, options: { transports: [socket, hc] } });
    await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { transportId: 'hc' } });
    const answer = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hello' } });
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'transport-unavailable' } });
    expect(socket.sent).toHaveLength(0);
  });

  it('called by the page actions (the URL placeholder {sessionId} is ALSO in the body): the echoed session id is dropped for the reply and the session transport, another value is still refused', async () => {
    const id = putSession(box, process.pid);
    const [socket, hc] = both() as [FakeTransport, FakeTransport];
    const m = makeModule({ dataDir: box.data, options: { transports: [socket, hc] } });
    const set = await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { sessionId: id, transportId: 'hc' } });
    expect(set).toMatchObject({ status: 200, body: { ok: true, sessionOverrideTransportId: 'hc' } });
    const sent = await m.call('POST', `/sessions/${id}/reply`, { body: { sessionId: id, text: 'hello', messageId: 'page-1' } });
    expect(sent.body).toMatchObject({ ok: true, transportId: 'hc', messageId: 'page-1' });
    expect(hc.sent.map((message) => message.text)).toEqual(['hello']);
    const other = await m.call('POST', `/sessions/${id}/reply`, { body: { sessionId: ID(2), text: 'again' } });
    expect(other).toMatchObject({ status: 400, body: { ok: false, error: { message: expect.stringContaining("'sessionId'") } } });
    expect((await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { sessionId: ID(2), transportId: 'socket' } })).status).toBe(400);
    expect(hc.sent).toHaveLength(1);
  });

  it('the session-transport refusal also has the top-level "message. hint" the shell fetcher throws, and so has the refusal of a reply (sensitive route)', async () => {
    const id = putSession(box, process.pid);
    const m = withBoth();
    const transport = await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { sessionId: id, transportId: 'pigeon' } });
    expect(transport.body.message).toContain(transport.body.error.hint);
    const reply = await m.call('POST', `/sessions/${id}/reply`, { body: { sessionId: id } });
    expect(reply.status).toBe(400);
    expect(reply.body.message).toContain(reply.body.error.hint);
  });

  it('PUT default changes the default for the sessions without override', async () => {
    const id = putSession(box, process.pid);
    const m = withBoth();
    expect((await m.call('PUT', '/reply/transport/default', { body: { transportId: 'hc' } })).body).toEqual({ ok: true, defaultTransportId: 'hc' });
    expect((await m.call('GET', `/sessions/${id}/reply/status`)).body.selectedTransportId).toBe('hc');
  });

  it('an unknown transport id is a 400 that lists the valid ids, and nothing is written', async () => {
    const id = putSession(box, process.pid);
    const m = withBoth();
    const answer = await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { transportId: 'pigeon' } });
    expect(answer).toMatchObject({ status: 400, body: { ok: false, error: { code: 'unknown-transport', message: expect.stringContaining('socket, hc'), hint: expect.stringContaining('socket, hc') } } });
    expect((await m.call('PUT', '/reply/transport/default', { body: { transportId: 'pigeon' } })).status).toBe(400);
    expect(existsSync(join(box.config, 'transports.json'))).toBe(false);
  });

  it('the default-transport refusal also has the top-level message the shell fetcher throws (the page runs it as a $actions handler)', async () => {
    const m = withBoth();
    const answer = await m.call('PUT', '/reply/transport/default', { body: { transportId: 'pigeon' } });
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'unknown-transport' }, message: expect.stringContaining('socket, hc') });
    expect(answer.body.message).toContain(answer.body.error.hint);
  });

  it('refuses a bad body, a null default and an unknown session, and writes nothing', async () => {
    const id = putSession(box, process.pid);
    const m = withBoth();
    expect((await m.call('PUT', `/sessions/${id}/reply/transport`, { body: {} })).status).toBe(400);
    expect((await m.call('PUT', `/sessions/${id}/reply/transport`, { body: { transportId: 'hc', extra: 1 } })).status).toBe(400);
    expect((await m.call('PUT', '/reply/transport/default', { body: { transportId: null } })).status).toBe(400);
    expect((await m.call('PUT', '/sessions/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/reply/transport', { body: { transportId: 'hc' } })).status).toBe(404);
    expect(existsSync(join(box.config, 'transports.json'))).toBe(false);
  });

  it('POST reply accepts no transport field and says where to choose it', async () => {
    const id = putSession(box, process.pid);
    const answer = await withBoth().call('POST', `/sessions/${id}/reply`, { body: { text: 'x', transportId: 'hc' } });
    expect(answer.status).toBe(400);
    expect(JSON.stringify(answer.body)).toContain('PUT /sessions/:sessionId/reply/transport');
  });
});

describe('replyMarker (D-2026-11-19-a): what is sent, what the status says, how delivery is confirmed', () => {
  const setMarker = (mode: string): void => writeFileSync(join(box.config, 'config.yml'), `replyMarker: ${mode}\n`);
  const statusOf = (id: string, m = module_()) => m.call('GET', `/sessions/${id}/reply/status`);
  /** Seconds (for userLine) of "a moment after now" on the fixed clock of the fixtures. */
  const soon = (): number => (Date.now() - Date.UTC(2026, 10, 15, 10, 0, 0)) / 1000 + 5;

  it('says none by default, from the default, on the setting and on every transport', async () => {
    const id = putSession(box, process.pid);
    const { body } = await statusOf(id);
    expect(body.replyMarker).toEqual({ mode: 'none', source: 'default', text: expect.stringContaining('no origin marker') });
    expect(body.transports.map((entry: { marker: string }) => entry.marker)).toEqual(['none']);
  });

  it.each([
    ['short', (messageId: string) => `[agent-manager-web #${messageId}]\nhi`],
    ['full', (messageId: string) => `[web reply via agent-manager #${messageId}]\nhi`],
  ])('replyMarker %s: the reply starts with the marker and the status says so', async (mode, expected) => {
    const id = putSession(box, process.pid);
    setMarker(mode);
    const transport = fakeTransport();
    const m = module_(transport);
    const { body } = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hi' } });
    expect(transport.sent[0]!.text).toBe(expected(body.messageId as string));
    const status = (await statusOf(id, m)).body;
    expect(status.replyMarker).toMatchObject({ mode, source: 'config.yml' });
    expect(status.transports[0].marker).toBe(mode);
  });

  it('a transport that never adds a marker says none whatever the setting', async () => {
    const id = putSession(box, process.pid);
    setMarker('full');
    const m = module_({ ...fakeTransport(), marker: 'none' });
    const status = (await statusOf(id, m)).body;
    expect(status.replyMarker.mode).toBe('full');
    expect(status.transports[0].marker).toBe('none');
  });

  it('an invalid replyMarker: the send is refused with the fix, the status warns and says the mode is unknown', async () => {
    const id = putSession(box, process.pid);
    setMarker('loud');
    const transport = fakeTransport();
    const m = module_(transport);
    const sent = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hi' } });
    expect(sent.body).toMatchObject({ ok: false, error: { code: 'invalid-config', message: expect.stringContaining('replyMarker must be one of none, short, full') } });
    expect(transport.sent).toEqual([]);
    const status = (await statusOf(id, m)).body;
    expect(status.replyMarker).toMatchObject({ mode: null, source: '' });
    expect(status.transports[0].marker).toBeNull();
    expect(status.warnings.join(' ')).toContain('replyMarker must be one of none, short, full');
    expect(status.warnings.join(' ')).toContain('reply-marker set');
  });

  it('socket: confirmed by origin.msg_id with no marker in the text', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    writeLines(file, [userLine(1, 'earlier')]);
    const m = module_();
    const sent = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hello agent' } });
    const messageId = sent.body.messageId as string;
    expect((await statusOf(id, m)).body.messages[0]).toMatchObject({ messageId, state: 'sent' });
    const peer = { ...userLine(soon(), 'Another Claude session sent a message:\nhello agent'), origin: { kind: 'peer', msg_id: wireMsgId(messageId) } };
    writeLines(file, [peer], true);
    expect((await statusOf(id, m)).body.messages[0]).toMatchObject({ messageId, state: 'confirmed', ui: 'seen', reason: expect.stringContaining('origin.msg_id') });
  });

  it('hc: confirmed by the whole text of a human line after the send, not by a longer line', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    writeLines(file, [userLine(1, 'earlier')]);
    const m = module_(fakeTransport({ id: 'hc' }));
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'hc' }));
    const sent = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'fix the build' } });
    const messageId = sent.body.messageId as string;
    writeLines(file, [userLine(soon(), 'please fix the build now')], true);
    expect((await statusOf(id, m)).body.messages[0]).toMatchObject({ messageId, state: 'sent' });
    writeLines(file, [userLine(soon() + 1, 'fix the build')], true);
    expect((await statusOf(id, m)).body.messages[0]).toMatchObject({ messageId, state: 'confirmed', ui: 'seen', reason: expect.stringContaining('exact text') });
  });

  it('hc: two identical replies are confirmed once each has its own line', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    writeLines(file, [userLine(1, 'earlier')]);
    const m = module_(fakeTransport({ id: 'hc' }));
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'hc' }));
    await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'ok' } });
    await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'ok' } });
    writeLines(file, [userLine(soon(), 'ok')], true);
    // One line for two identical replies: which one arrived cannot be told, so neither is confirmed (it is not claimed for the first one by default).
    expect((await statusOf(id, m)).body.messages.map((message: { state: string }) => message.state)).toEqual(['sent', 'sent']);
    writeLines(file, [userLine(soon() + 1, 'ok')], true);
    expect((await statusOf(id, m)).body.messages.map((message: { state: string }) => message.state)).toEqual(['confirmed', 'confirmed']);
  });
});

describe('replies without a marker in the log, and one bad record in the status', () => {
  const statusOf = (id: string, m = module_()) => m.call('GET', `/sessions/${id}/reply/status`);
  const soon = (): number => (Date.now() - Date.UTC(2026, 10, 15, 10, 0, 0)) / 1000 + 5;
  const peerLine = (seconds: number, text: string, msgId: string): Record<string, unknown> => ({ ...userLine(seconds, text), isMeta: true, promptSource: 'system', turnOrigin: 'peer', origin: { kind: 'peer', msg_id: msgId } });

  it('the log gives a reply sent with marker none its web-reply shape (webReply from origin.msg_id) and marks its queue line', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    writeLines(file, [userLine(1, 'earlier')]);
    const m = module_();
    const sent = await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'hello agent' } });
    const messageId = sent.body.messageId as string;
    expect(sent.body.messageId).toEqual(expect.any(String));
    writeLines(file, [peerLine(soon(), `Another Claude session sent a message:\nhello agent\n\nThis came from another Claude session. Reply to it.`, wireMsgId(messageId))], true);
    const { body } = await m.call('GET', `/sessions/${id}/log`);
    const prompt = body.entries.find((entry: { kind: string; source?: string }) => entry.kind === 'user-prompt' && entry.source === 'peer');
    expect(prompt).toMatchObject({ webReply: { messageId, text: 'hello agent' } });
    // The same peer line of ANOTHER message id is a plain peer message.
    writeLines(file, [peerLine(soon() + 1, 'Another Claude session sent a message:\nhello agent\n\nThis came from another Claude session.', wireMsgId('m-someone-else'))], true);
    const again = (await m.call('GET', `/sessions/${id}/log`)).body.entries.filter((entry: { kind: string; source?: string }) => entry.kind === 'user-prompt' && entry.source === 'peer');
    expect(again.map((entry: { webReply?: unknown }) => entry.webReply !== undefined)).toEqual([true, false]);
  });

  it('one reply whose state cannot be computed is listed as unknown with the error; the others and the status stay fine', async () => {
    const id = putSession(box, process.pid);
    const m = makeModule({ dataDir: box.data, options: { transports: [fakeTransport({ id: 'socket' }), fakeTransport({ id: 'hc' })] } });
    const { appendAudit } = await import('@wadeck-app/agent-manager-core/reply');
    const base = { sessionId: id, imagePaths: [], priority: 'next' as const, outcome: 'sent' };
    await appendAudit(box.config, { ...base, time: Date.now() - 2_000, text: 'fine', transport: 'socket', msgId: 'm-good' });
    // A text over the cap cannot be composed again to look for it in the transcript: deliveryState throws for this one only.
    await appendAudit(box.config, { ...base, time: Date.now() - 1_000, text: 'x'.repeat(25_000), transport: 'hc', msgId: 'm-bad' });
    const { status, body } = await m.call('GET', `/sessions/${id}/reply/status`);
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    const bad = body.messages.find((message: { messageId: string }) => message.messageId === 'm-bad');
    expect(bad).toMatchObject({ state: 'unknown', ui: 'delivered', reason: expect.stringContaining('could not be computed'), hint: expect.stringContaining('The message was sent') });
    expect(body.messages.find((message: { messageId: string }) => message.messageId === 'm-good')).toMatchObject({ state: 'sent' });
  });

  it('hc: two identical replies and only one matching line confirm neither; the second line confirms both', async () => {
    const id = putSession(box, process.pid);
    const file = transcriptFile(box, id);
    writeLines(file, [userLine(1, 'earlier')]);
    const m = module_(fakeTransport({ id: 'hc' }));
    writeFileSync(join(box.config, 'transports.json'), JSON.stringify({ default: 'hc' }));
    await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'ok' } });
    await m.call('POST', `/sessions/${id}/reply`, { body: { text: 'ok' } });
    writeLines(file, [userLine(soon(), 'ok')], true);
    const one = (await statusOf(id, m)).body.messages;
    expect(one.map((message: { state: string }) => message.state)).toEqual(['sent', 'sent']);
    expect(one[0].reason).toContain('2 identical replies were sent but 1 matching line(s)');
    writeLines(file, [userLine(soon() + 1, 'ok')], true);
    expect((await statusOf(id, m)).body.messages.map((message: { state: string }) => message.state)).toEqual(['confirmed', 'confirmed']);
  });
});
