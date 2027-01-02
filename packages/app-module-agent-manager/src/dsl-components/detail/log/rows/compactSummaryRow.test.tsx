import { fireEvent, screen } from '@testing-library/react';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { row, threadAnchorOf } from '#dsl-components/detail/deps.js';
import { collectMyMessages } from '#dsl-components/logic/log/myMessages.js';
import { resetPending } from '#dsl-components/detail/pending.js';
import { answer, assistantText, userPrompt } from '#commons/situations/logEntries.js';
import { describeEntry } from './rowModel.js';
import { LogViewer } from '../LogViewer.js';

const session = row({ displayName: 'claude-plugin-owner' });

function serveEntries(entries: LogEntry[]): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => answer(entries) }) as unknown as Response),
  );
}

beforeEach(() => {
  resetPending();
  Element.prototype.scrollIntoView = vi.fn();
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => window.setTimeout(() => callback(0), 0)) as typeof window.requestAnimationFrame;
});
afterEach(() => vi.unstubAllGlobals());

const FIRST = 'This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier part.';
const SECOND = 'Summary:\n1. Primary request: do the thing.';
const TEXT = `${FIRST}\n\n${SECOND}`;

function summary(key: string, text = TEXT, extra: Record<string, unknown> = {}): LogEntry {
  return { kind: 'compact-summary', key, offset: 0, timestamp: 1_500, uuid: `uuid-${key}`, text, textTruncated: false, textBytes: text.length, ...extra } as unknown as LogEntry;
}

describe('compaction summary row', () => {
  it('is part of the collapsed compaction row, never a "You" message', async () => {
    serveEntries([userPrompt('u1', 'please compact'), summary('s1'), assistantText('a1', 'Done, continuing.')]);
    render(<LogViewer session={session} />);
    expect(await screen.findByText('Compaction')).toBeInTheDocument();
    // Only the real message of the person is a "You".
    expect(screen.getAllByText('You')).toHaveLength(1);
    expect(screen.queryByText(/Primary request/)).toBeNull();
  });

  it('opens to the summary line (first line as preview), then to the whole text', async () => {
    serveEntries([summary('s1')]);
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByText('Compaction'));
    expect(await screen.findByText(FIRST)).toBeInTheDocument();
    expect(screen.queryByText(/Primary request/)).toBeNull();
    fireEvent.click(screen.getByText('Compaction summary'));
    expect(await screen.findByText(/Primary request: do the thing/)).toBeInTheDocument();
  });

  it('the model is a quiet meta row, expandable when the text has more than the first line', () => {
    const model = describeEntry(summary('s1'));
    expect(model).toMatchObject({ role: 'meta', tone: 'muted', label: 'Compaction summary', expandable: true });
    expect(model.summary.startsWith('This session is being continued')).toBe(true);
    expect(describeEntry(summary('s2', 'one line only')).expandable).toBe(false);
  });
});

describe('compaction summary is not a message of the person', () => {
  it('is not in the "my messages" list', () => {
    const mine = collectMyMessages([userPrompt('u1', 'first'), summary('s1'), assistantText('a1', 'ok'), userPrompt('u2', 'second')], false);
    expect(mine.items.map((item) => item.key)).toEqual(['u2', 'u1']);
  });

  it('offers no thread', () => {
    expect(threadAnchorOf(summary('s1'))).toBeUndefined();
  });
});
