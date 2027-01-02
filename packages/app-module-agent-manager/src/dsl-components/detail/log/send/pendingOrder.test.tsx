import { act, screen } from '@testing-library/react';
import { render } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { row } from '#dsl-components/detail/deps.js';
import { addPending, resetPending } from '#dsl-components/detail/pending.js';
import { answer, assistantText, userPrompt } from '#commons/situations/logEntries.js';
import { LogViewer } from '../LogViewer.js';

const session = row({ displayName: 'order-agent' });
const SID = session.sessionId;

beforeEach(() => {
  resetPending();
  Element.prototype.scrollIntoView = vi.fn();
  window.requestAnimationFrame = ((callback: FrameRequestCallback) => window.setTimeout(() => callback(0), 0)) as typeof window.requestAnimationFrame;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a message sent from the page that the transcript never echoes (a slash command) sits in time order', () => {
  it('is drawn before the transcript rows written after it was sent, not at the bottom', async () => {
    const sentAt = Date.now() - 20_000;
    const entries: LogEntry[] = [userPrompt('u0', 'earlier prompt', sentAt - 60_000), assistantText('a1', 'newer reply', sentAt + 10_000)];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => answer(entries) }) as unknown as Response),
    );
    render(<LogViewer session={session} />);
    await screen.findByText('newer reply');
    act(() => addPending({ messageId: 'slash-1', sessionId: SID, text: '/reload-plugins', imageCount: 0, sentAt, state: 'delivered', priority: 'next' }));
    const sent = await screen.findByText('/reload-plugins');
    const before = screen.getByText('earlier prompt');
    const after = screen.getByText('newer reply');
    expect(before.compareDocumentPosition(sent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(sent.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('stays at the bottom when every transcript row is older than the send', async () => {
    const sentAt = Date.now() - 5_000;
    const entries: LogEntry[] = [userPrompt('u0', 'earlier prompt', sentAt - 60_000), assistantText('a1', 'older reply', sentAt - 30_000)];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => answer(entries) }) as unknown as Response),
    );
    render(<LogViewer session={session} />);
    await screen.findByText('older reply');
    act(() => addPending({ messageId: 'slash-2', sessionId: SID, text: '/resume', imageCount: 0, sentAt, state: 'delivered', priority: 'next' }));
    const sent = await screen.findByText('/resume');
    expect(screen.getByText('older reply').compareDocumentPosition(sent) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
