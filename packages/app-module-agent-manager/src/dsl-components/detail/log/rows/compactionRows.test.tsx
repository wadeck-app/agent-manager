import { fireEvent, screen } from '@testing-library/react';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { row } from '#dsl-components/detail/deps.js';
import { resetPending } from '#dsl-components/detail/pending.js';
import { answer, assistantText, userPrompt } from '#commons/situations/logEntries.js';
import { buildRows, mergeSystemRows } from './grouping.js';
import { describeRow } from './rowModel.js';
import { LogViewer } from '../LogViewer.js';

// The sequences are the ones of real transcripts (2026-12-22): a manual /compact is boundary (system, compact_boundary), the summary (user, isCompactSummary),
// the caveat (user, isMeta, local-command-caveat), the command, its output (local-command-stdout), then the hook SessionStart:compact; an automatic
// compaction has no command lines but a `model` attachment between the summary and the hook.
const session = row({ displayName: 'claude-plugin-owner' });
let n = 0;
const key = (): string => `k${(n += 1)}`;

const base = (kind: string, extra: Record<string, unknown>): LogEntry => ({ kind, key: key(), offset: n * 10, timestamp: 1_000 + n, ...extra }) as unknown as LogEntry;

const boundary = (trigger = 'manual'): LogEntry =>
  base('system-notice', { noticeKind: 'compact-boundary', subtype: 'compact_boundary', isMeta: false, level: 'info', text: 'Conversation compacted', compactTrigger: trigger, compactPreTokens: 135_052, compactPostTokens: 18_189, compactDurationMs: 48_173 });
const summary = (): LogEntry => base('compact-summary', { text: 'This session is being continued from a previous conversation.\n\nSummary:\n1. Primary request: do the thing.', textTruncated: false, textBytes: 90 });
const harness = (label: string, text: string, summaryText: string, detail = ''): LogEntry => ({ ...userPrompt(key(), text), harness: { label, summary: summaryText, detail, tags: [] } }) as LogEntry;
const caveat = (): LogEntry => harness('Command caveat', '<local-command-caveat>The command below was run directly</local-command-caveat>', 'The command below was run directly');
const command = (): LogEntry => harness('Command /compact', '<command-name>/compact</command-name>', '/compact');
const output = (): LogEntry => harness('Command output', '<local-command-stdout>Compacted (ctrl+o to see full summary)</local-command-stdout>', 'Compacted (ctrl+o to see full summary)', 'Compacted (ctrl+o to see full summary)\nPreCompact [role-pre-compact.js] completed successfully');
const modelInfo = (): LogEntry => base('model-info', { modelId: 'claude-sonnet-5-5', displayName: 'Sonnet 5.5' });
const hook = (name: string): LogEntry => base('hook', { hookEvent: name.split(':')[0], hookName: name, outcome: 'success', attachmentType: 'hook_success', output: 'ROLE ACTIVE: the context was just compacted.' });

const rowsOf = (entries: LogEntry[]) => mergeSystemRows(buildRows(entries));

beforeEach(() => {
  n = 0;
  resetPending();
  Element.prototype.scrollIntoView = vi.fn();
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => window.setTimeout(() => callback(0), 0)) as typeof window.requestAnimationFrame;
});
afterEach(() => vi.unstubAllGlobals());

describe('compaction rows', () => {
  it('a manual /compact (boundary, summary, caveat, command, output, hook) is ONE row between the messages', () => {
    const before = userPrompt('before', 'hello');
    const after = assistantText('after', 'continuing');
    const rows = rowsOf([before, boundary(), summary(), caveat(), command(), output(), hook('SessionStart:compact'), after]);
    expect(rows.map((r) => r.type)).toEqual(['entry', 'compaction', 'entry']);
    expect(rows[1]).toMatchObject({ type: 'compaction' });
    expect((rows[1] as { entries: LogEntry[] }).entries).toHaveLength(6);
  });

  it('an automatic compaction (model line between the summary and the hook) is ONE row too', () => {
    const rows = rowsOf([boundary('auto'), summary(), modelInfo(), hook('SessionStart:compact'), assistantText('a', 'go')]);
    expect(rows.map((r) => r.type)).toEqual(['compaction', 'entry']);
  });

  it('what is not part of it ends the row: another hook, a message, a second compaction starts its own', () => {
    expect(rowsOf([boundary(), summary(), hook('PreToolUse:Bash')]).map((r) => r.type)).toEqual(['compaction', 'system']);
    expect(rowsOf([boundary(), summary(), userPrompt('u', 'next'), caveat()]).map((r) => r.type)).toEqual(['compaction', 'entry', 'entry']);
    expect(rowsOf([boundary(), summary(), boundary(), summary()]).map((r) => r.type)).toEqual(['compaction', 'compaction']);
  });

  it('the caveat of the NEXT command is not taken: only the caveat before the /compact command and the output after it', () => {
    const next = [caveat(), harness('Command /model', '<command-name>/model</command-name>', '/model'), harness('Command output', '<local-command-stdout>Set model</local-command-stdout>', 'Set model')];
    const rows = rowsOf([boundary(), summary(), caveat(), command(), output(), hook('SessionStart:compact'), ...next]);
    expect(rows.map((r) => r.type)).toEqual(['compaction', 'entry', 'entry', 'entry']);
  });

  it('a lone /compact command with no boundary around stays what it was', () => {
    expect(rowsOf([caveat(), command(), output()]).map((r) => r.type)).toEqual(['entry', 'entry', 'entry']);
  });

  it('the header says what happened in one line: trigger, tokens before and after', () => {
    const model = describeRow(rowsOf([boundary(), summary(), caveat(), command(), output(), hook('SessionStart:compact')])[0]!);
    expect(model).toMatchObject({ role: 'meta', tone: 'muted', label: 'Compaction', expandable: true });
    expect(model.summary).toBe('manual, 135k to 18k tokens, 48 s');
  });

  it('the summary degrades to the trigger when the figures are missing (an older Claude Code)', () => {
    const bare = { ...boundary('auto'), compactPreTokens: undefined, compactPostTokens: undefined, compactDurationMs: undefined } as LogEntry;
    expect(describeRow(rowsOf([bare, summary()])[0]!).summary).toBe('auto');
  });
});

describe('compaction row in the log', () => {
  function serve(entries: LogEntry[]): void {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => answer(entries) }) as unknown as Response),
    );
  }

  it('shows one collapsed row instead of the four, and the details after a click', async () => {
    serve([userPrompt('u0', 'compact now'), boundary(), summary(), caveat(), command(), output(), hook('SessionStart:compact'), assistantText('a0', 'Back to work')]);
    render(<LogViewer session={session} />);
    expect(await screen.findByText('Compaction')).toBeInTheDocument();
    expect(screen.queryByText('Command caveat')).toBeNull();
    expect(screen.queryByText('Command /compact')).toBeNull();
    expect(screen.queryByText('Command output')).toBeNull();
    expect(screen.queryByText('Compaction summary')).toBeNull();
    // The messages around it stay.
    expect(screen.getByText('compact now')).toBeInTheDocument();
    expect(screen.getByText('Back to work')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Compaction'));
    expect(await screen.findByText('Compaction summary')).toBeInTheDocument();
    expect(screen.getByText('Command /compact')).toBeInTheDocument();
    expect(screen.getByText('Command output')).toBeInTheDocument();
  });
});
