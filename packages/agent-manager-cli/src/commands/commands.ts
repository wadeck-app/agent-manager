import type { Command } from '../framework/command.js';
import { CLI_COMMANDS } from './cli/cli.js';
import { startCommand, statusCommand, stopCommand } from './daemon/daemon.js';
import { LAUNCH_ROOTS_COMMANDS } from './launchRoots.js';
import { REPLY_COMMANDS } from './reply/reply.js';
import { REPLY_MARKER_COMMANDS } from './reply/replyMarker.js';
import { REMOTE_COMMANDS } from './remote.js';
import { SESSIONS_COMMANDS } from './sessions.js';
import { TRANSPORT_COMMANDS } from './reply/transport.js';

export const COMMANDS: Command[] = [startCommand, stopCommand, statusCommand, ...TRANSPORT_COMMANDS, ...SESSIONS_COMMANDS, ...REPLY_COMMANDS, ...REMOTE_COMMANDS, ...REPLY_MARKER_COMMANDS, ...LAUNCH_ROOTS_COMMANDS, ...CLI_COMMANDS];
