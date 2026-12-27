// agent-manager reply --session <id> [--id <id>] [--origin <label>] -- sends the text read on STDIN to a session of THIS machine through the same reply service as the web route (transports, dedupe by id, rate limit, audit). Run on this machine by another one through `machine run` (AGENT-87, T-37).
import { DEFAULT_RATE_LIMIT, MAX_TEXT_CHARS, createReplyService, findSentInAudit, implementedTransports, readAudit } from '@wadeck-app/agent-manager-core/reply';
import { randomUUID } from 'node:crypto';
import type { Command, CommandOutput } from '../framework/command.js';
import { CliError, UsageError } from '../shared/errors.js';
import { findSession, guarded, readRegistry } from './transport.js';

const ORIGIN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/**
 * The reply service counts its rate limit in memory, and this verb is one process per message: the limit of a session is counted from the audit file
 * instead (the web route writes the same file), so that a loop of calls from a peer cannot flood a session. A retry of a message already sent skips it.
 */
async function assertRate(configDir: string, sessionId: string, messageId: string): Promise<void> {
  if ((await findSentInAudit(configDir, messageId)) !== undefined) {
    return;
  }
  const now = Date.now();
  const { records } = await readAudit(configDir, { sessionId, sinceMs: now - DEFAULT_RATE_LIMIT.windowMs, limit: DEFAULT_RATE_LIMIT.max + 1 });
  const recent = records.filter((record) => record.outcome === 'sent' && now - record.time < DEFAULT_RATE_LIMIT.windowMs);
  if (recent.length >= DEFAULT_RATE_LIMIT.max) {
    const waitS = Math.ceil((DEFAULT_RATE_LIMIT.windowMs - (now - recent[recent.length - 1]!.time)) / 1000);
    throw new CliError(`${recent.length} replies were sent to this session in the last ${Math.round(DEFAULT_RATE_LIMIT.windowMs / 1000)} s (limit ${DEFAULT_RATE_LIMIT.max}); wait about ${waitS} s, then send again with the same --id`);
  }
}

const replyCommand: Command = {
  name: 'reply',
  summary: 'Send the text read on STDIN to a session of this machine (same service as the web reply: dedupe by --id, rate limit, transports, audit). --json prints the delivery record',
  args: [],
  options: {
    session: { type: 'string', valueName: 'id', description: 'The session (its full id, or the start of it when unambiguous)' },
    id: { type: 'string', valueName: 'uuid', description: 'The message id; give the same one on a retry and nothing is sent twice (default: a new one)' },
    origin: { type: 'string', valueName: 'label', description: 'A label of the sender, recorded in the audit (default: cli). It is a label only, never an identity' },
  },
  run: async (context): Promise<CommandOutput> => {
    const wanted = context.options.value('session')?.trim();
    if (wanted === undefined || wanted === '') {
      throw new UsageError("option '--session' is required: the session to send to", 'agent-manager reply');
    }
    const origin = context.options.value('origin') ?? 'cli';
    if (!ORIGIN.test(origin)) {
      throw new UsageError(`option '--origin' must be a short name (letters, digits, '.', '_', '-'), got '${origin.slice(0, 40)}'`, 'agent-manager reply');
    }
    const messageId = context.options.value('id')?.trim() ?? randomUUID();
    if (context.stdin === undefined) {
      throw new CliError('this build was started without a standard input, so there is no text to send: pipe it, e.g.  echo "text" | agent-manager reply --session <id>');
    }
    const text = (await context.stdin()).replace(/\r\n/g, '\n').replace(/\n$/, '');
    if (text.trim() === '') {
      throw new CliError('the text on the standard input is empty: pipe the message, e.g.  echo "text" | agent-manager reply --session <id>');
    }
    if (text.length > MAX_TEXT_CHARS) {
      throw new CliError(`the text is ${text.length} characters, the maximum is ${MAX_TEXT_CHARS}: shorten it`);
    }
    const session = await findSession(context, wanted);
    await guarded(async () => {
      await assertRate(context.configDir, session.sessionId, messageId);
    });
    const service = createReplyService({ configDir: context.configDir, transports: implementedTransports, readSessions: () => readRegistry(context) });
    // A duplicate (the same id was already sent) is a success.
    const record = await guarded(() => service.send({ sessionId: session.sessionId, text, id: messageId, origin }));
    const json = {
      schema: 1,
      id: record.id,
      sessionId: record.sessionId,
      state: record.state,
      transportId: record.transportId,
      sentAt: record.sentAt,
      duplicate: record.duplicate === true,
      ...(record.livenessWarning === undefined ? {} : { livenessWarning: record.livenessWarning }),
    };
    return {
      json,
      lines: [`${record.duplicate === true ? 'Already sent' : 'Sent'} (${record.state}) to ${record.sessionId} through ${record.transportId}, message ${record.id}. Delivery is not confirmed here: it is read from the transcript by the Agents page.`],
    };
  },
};

export const REPLY_COMMANDS: Command[] = [replyCommand];
