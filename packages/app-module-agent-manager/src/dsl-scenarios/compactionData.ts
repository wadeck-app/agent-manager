import type { LogEntry } from '../commons/api.js';

/*
 * The transcript of the scenario `compaction`: the lines Claude Code writes for a manual /compact (boundary, summary, caveat, command, output, hook
 * SessionStart:compact) and for an automatic compaction (boundary, summary, model line, hook), between messages of the person and of the agent. The figures
 * and the order are the ones of real transcripts (2026-12-22).
 */

export const COMPACTION_ID = '00000000-0000-4000-8000-000000000091';

const MINUTE = 60_000;

const SUMMARY = [
  'This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier part of the conversation.',
  '',
  'Summary:',
  '1. Primary request: move the billing service to the new schema, keeping the shop open.',
  '2. Done so far: the invoices table is copied, the rollback script is written.',
  '3. Next: switch the read path behind the feature flag and run the migration tests.',
].join('\n');

export function compactionEntries(now: number): LogEntry[] {
  let index = 0;
  const line = (kind: string, extra: Record<string, unknown>): LogEntry => {
    index += 1;
    return { kind, key: `c${index}`, offset: index * 100, timestamp: now - (40 - index) * MINUTE, uuid: `u-compaction-${index}`, ...extra } as unknown as LogEntry;
  };
  const prompt = (text: string, harness?: { label: string; summary: string; detail: string }): LogEntry =>
    line('user-prompt', { source: harness === undefined ? 'human' : 'other', queued: false, isMeta: false, text, textTruncated: false, textBytes: text.length, images: [], ...(harness === undefined ? {} : { harness: { ...harness, tags: [] } }) });
  const assistant = (text: string): LogEntry => line('assistant-text', { text, textTruncated: false, textBytes: text.length, model: 'claude-sonnet-5-5' });
  const boundary = (trigger: string, pre: number, post: number, took: number): LogEntry =>
    line('system-notice', { noticeKind: 'compact-boundary', subtype: 'compact_boundary', isMeta: false, level: 'info', text: 'Conversation compacted', compactTrigger: trigger, compactPreTokens: pre, compactPostTokens: post, compactDurationMs: took });
  const summary = (): LogEntry => line('compact-summary', { text: SUMMARY, textTruncated: false, textBytes: SUMMARY.length });
  const hook = (): LogEntry =>
    line('hook', { hookEvent: 'SessionStart', hookName: 'SessionStart:compact', outcome: 'success', attachmentType: 'hook_success', output: 'ROLE ACTIVE: the context was just compacted. Re-read the session files.', durationMs: 120 });
  return [
    prompt('Review the migration plan for the billing service'),
    assistant('The plan has three steps; the second one needs a freeze of about ten minutes.'),
    prompt('Please compact the context before we go on'),
    boundary('manual', 135_052, 18_189, 48_173),
    summary(),
    prompt('<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request.</local-command-caveat>', { label: 'Command caveat', summary: 'The command below was run directly in Claude Code, not sent to you as a request.', detail: '' }),
    prompt('<command-name>/compact</command-name>', { label: 'Command /compact', summary: '/compact', detail: '' }),
    prompt('<local-command-stdout>Compacted (ctrl+o to see full summary)\nPreCompact [role-pre-compact.js] completed successfully</local-command-stdout>', {
      label: 'Command output',
      summary: 'Compacted (ctrl+o to see full summary)',
      detail: 'Compacted (ctrl+o to see full summary)\nPreCompact [role-pre-compact.js] completed successfully',
    }),
    hook(),
    assistant('Context compacted. Next step: switch the read path behind the feature flag.'),
    assistant('The read path is switched; running the migration tests now.'),
    boundary('auto', 468_765, 25_320, 63_569),
    summary(),
    line('model-info', { modelId: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5' }),
    hook(),
    assistant('Back after the automatic compaction: the tests pass.'),
  ];
}
