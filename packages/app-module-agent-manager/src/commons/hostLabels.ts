import type { OwnedHostKind } from '../dsl-components/shared.js';

/** The label of a host, the same word everywhere (rows, header, dialog). */
export const HOST_LABEL: Record<OwnedHostKind, string> = { 'stream-json': 'Web', hc: 'Terminal', bg: 'Background' };

/** What the host means, for the tooltip of its badge. */
export const HOST_MEANING: Record<OwnedHostKind, string> = {
  'stream-json': 'Web: a Claude Code child process owned by the agent-manager daemon; permission requests are answered in this page.',
  hc: 'Terminal: Claude Code running in a herdr-core terminal; permission requests are answered in that terminal.',
  bg: 'Background: a claude --bg session hosted by the Claude Code supervisor, so it outlives agent-manager; answer permission prompts with claude attach.',
};
