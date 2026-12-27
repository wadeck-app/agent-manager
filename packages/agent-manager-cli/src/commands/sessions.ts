// agent-manager sessions list [--json] -- the sessions of the Claude Code registry of THIS machine, the table fields only. Read-only, no daemon. `--json` is what another machine reads through `machine run` (AGENT-87, T-37).
import { SESSIONS_LIST_SCHEMA, toRemoteRow, type SessionsListPayload } from '@wadeck-app/agent-manager-core/remote';
import type { Command, CommandOutput } from '../framework/command.js';
import { CliError } from '../shared/errors.js';
import { currentVersion } from '../version.js';
import { readRegistry } from './reply/transport.js';

const listCommand: Command = {
  name: 'sessions list',
  summary: 'List the sessions of this machine (name, state, folder, liveness): the table fields only, no transcript, no full path. --json is the document another machine reads',
  args: [],
  options: {},
  run: async (context): Promise<CommandOutput> => {
    const registry = await readRegistry(context);
    if (!registry.ok) {
      const { message, hint } = registry.error;
      throw new CliError(`${message}. ${hint}`);
    }
    const payload: SessionsListPayload = {
      schema: SESSIONS_LIST_SCHEMA,
      agentManagerVersion: currentVersion(),
      generatedAt: Date.now(),
      sessions: registry.sessions.map(toRemoteRow),
      unreadable: registry.unreadable.length,
    };
    const lines = payload.sessions.map((row) => `${row.sessionId}  ${row.alive ? (row.status === '' ? '-' : row.status) : 'ended'}  ${row.name ?? row.folder}  (${row.folder})${row.livenessCheck === 'unknown' ? '  [not proved running]' : ''}`);
    if (lines.length === 0) {
      lines.push(`No session in ${registry.dir}.`);
    }
    if (payload.unreadable > 0) {
      lines.push(`Warning: ${payload.unreadable} registry file(s) could not be read (see the Agents page for the reasons).`);
    }
    return { json: payload, lines };
  },
};

export const SESSIONS_COMMANDS: Command[] = [listCommand];
