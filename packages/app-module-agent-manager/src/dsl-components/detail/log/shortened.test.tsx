import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntryResponse, LogEntry, LogResponse } from '../deps.js';
import { row } from '../deps.js';
// violations-suppress: ts/no-deep-relative the provider of the setting is not exported through deps.ts (test-only use)
import { ChatLayoutProvider } from '../../ui/ChatLayoutContext.js';
import { resetPending } from '../pending.js';
import { ChatFrame } from './ChatFrame.js';
import { answer, assistantText, toolCall, userPrompt } from './entryFixtures.js';
import { LogSessionContext } from './LogSessionContext.js';
import { LogViewer } from './LogViewer.js';
import { describeEntry } from './rowModel.js';
import { ShortenedText, type TextEntry } from './ShortenedText.js';
import { LIMITS_OF_ENTRY } from './shortenedFixtures.js';

const ELLIPSIS = String.fromCharCode(0x2026);
const session = row({ displayName: 'shop-owner' });

const json = (body: unknown, status = 200): Response => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;

/** The text a row shows once the log cut it: the first characters, flagged. */
const cut = (entry: LogEntry): LogEntry => ({ ...entry, textTruncated: true, textBytes: 6000 }) as LogEntry;

let logEntries: LogEntry[];
let entryAnswer: () => Promise<Response>;
let entryUrls: string[];

beforeEach(() => {
  entryUrls = [];
  resetPending();
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.includes('/guardrails/overview')) {
        return json({ ok: true, grants: [], sessions: [], problems: [], killSwitch: { active: false, path: '', errorText: '' } });
      }
      if (url.includes('/guardrails/sessions/')) {
        return json({ ok: false, code: 'not-installed', sessionId: 'x', cwd: '', cwdNote: '', grants: [], errorText: 'w-guardrails is not installed (looked in x). Install it.' });
      }
      if (url.includes('/log/entry')) {
        entryUrls.push(url);
        return entryAnswer();
      }
      return json(answer(logEntries) satisfies LogResponse);
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const whole = (entry: LogEntry, limits = LIMITS_OF_ENTRY): EntryResponse => ({ ok: true, sessionId: 's', entry, limits });

describe('a shortened message says so on its row and one click shows the whole text', () => {
  it.each([
    ['a prompt of the person', userPrompt('0.0', 'start of the prompt'), 'start of the prompt'],
    ['an answer of the assistant', assistantText('0.0', 'start of the answer'), 'start of the answer'],
  ])('%s: the note, the fetch of its key and offset, the full text in place, and back', async (_name, entry, preview) => {
    const shortened = { ...cut(entry), offset: 420 } as LogEntry;
    logEntries = [shortened];
    entryAnswer = async () => json(whole({ ...shortened, text: `${preview}, and then the whole rest of the text`, textTruncated: false } as LogEntry));
    render(<LogViewer session={session} />);
    const button = await screen.findByRole('button', { name: 'Shortened: show the full text' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/the whole rest of the text/)).toBeNull();
    fireEvent.click(button);
    expect(await screen.findByText(/and then the whole rest of the text/)).toBeInTheDocument();
    expect(entryUrls).toEqual(['/api/modules/agent-manager/sessions/' + encodeURIComponent(session.sessionId) + '/log/entry?key=0.0&offset=420']);
    const less = screen.getByRole('button', { name: 'Show less' });
    expect(less).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(less);
    expect(screen.queryByText(/the whole rest of the text/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Shortened: show the full text' })).toHaveAttribute('aria-expanded', 'false');
    // Folding back and opening again does not fetch twice.
    fireEvent.click(screen.getByRole('button', { name: 'Shortened: show the full text' }));
    expect(await screen.findByText(/and then the whole rest of the text/)).toBeInTheDocument();
    expect(entryUrls).toHaveLength(1);
  });

  it('a thinking block: open the row, then the same note', async () => {
    const thinking = { key: '0.0', offset: 0, kind: 'thinking', collapsible: true, text: 'first thoughts\nsecond line', textTruncated: true, textBytes: 9000 } as LogEntry;
    logEntries = [thinking];
    entryAnswer = async () => json(whole({ ...thinking, text: 'first thoughts\nsecond line\nthe end of the thinking', textTruncated: false } as LogEntry));
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: /Thinking/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Shortened: show the full text' }));
    expect(await screen.findByText(/the end of the thinking/)).toBeInTheDocument();
  });

  it('shows a loading state while the full text is fetched', async () => {
    logEntries = [cut(userPrompt('0.0', 'preview'))];
    let release: (response: Response) => void = () => undefined;
    entryAnswer = () => new Promise<Response>((resolve) => (release = resolve));
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Shortened: show the full text' }));
    expect(await screen.findByRole('button', { name: /Loading the full text/ })).toBeInTheDocument();
    await act(async () => release(json(whole({ ...userPrompt('0.0', 'preview and the rest'), textTruncated: false } as LogEntry))));
    expect(await screen.findByText('preview and the rest')).toBeInTheDocument();
  });

  it('a refusal of the server is shown with its message and hint, the preview stays, and the next click asks again', async () => {
    logEntries = [cut(userPrompt('0.0', 'preview'))];
    entryAnswer = async () => json({ ok: false, error: { code: 'entry-not-found', message: 'The line at offset 0 holds no entry 0.0', hint: 'The transcript may have been rewritten: reload the log and try again.' } }, 404);
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Shortened: show the full text' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The full text could not be loaded: The line at offset 0 holds no entry 0.0. The transcript may have been rewritten: reload the log and try again. Click again to retry.');
    expect(screen.getByText('preview')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shortened: show the full text' })).toHaveAttribute('aria-expanded', 'false');
    entryAnswer = async () => json(whole({ ...userPrompt('0.0', 'preview, now whole'), textTruncated: false } as LogEntry));
    fireEvent.click(screen.getByRole('button', { name: 'Shortened: show the full text' }));
    expect(await screen.findByText('preview, now whole')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(entryUrls).toHaveLength(2);
  });

  it('an unreachable server is an explicit error with what to do', async () => {
    logEntries = [cut(userPrompt('0.0', 'preview'))];
    entryAnswer = async () => {
      throw new TypeError('Failed to fetch');
    };
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Shortened: show the full text' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Cannot reach the app-core server.*Click again to retry/);
  });

  it('says it when even the full read is capped, and where to read the rest', async () => {
    logEntries = [cut(userPrompt('0.0', 'preview'))];
    entryAnswer = async () => json(whole({ ...userPrompt('0.0', 'preview and a longer part'), textTruncated: true, textBytes: 25_000 } as LogEntry));
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Shortened: show the full text' }));
    expect(await screen.findByText(/Still shortened: the log serves at most 20000 characters of a message/)).toBeInTheDocument();
    expect(screen.getByText(/Read the transcript file for the rest/)).toBeInTheDocument();
  });

  it('a text that was not shortened has no note and no fetch', async () => {
    logEntries = [userPrompt('0.0', 'short')];
    entryAnswer = async () => json({});
    render(<LogViewer session={session} />);
    expect(await screen.findByText('short')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Shortened/ })).toBeNull();
    expect(entryUrls).toEqual([]);
  });

  it('the old footer under the log is gone: no sentence about shortened entries, the size limit or unreadable lines', async () => {
    logEntries = [userPrompt('0.0', 'hello')];
    entryAnswer = async () => json({});
    const counters = { fieldsCut: 3, bodyCapped: true, unreadableLines: 2 };
    vi.mocked(fetch).mockImplementation(async (url) => (String(url).includes('/log/entry') ? json({}) : json(answer(logEntries, { truncated: counters }))));
    render(<LogViewer session={session} />);
    expect(await screen.findByText('hello')).toBeInTheDocument();
    expect(screen.queryByText(/shortened by the server/)).toBeNull();
    expect(screen.queryByText(/size limit/)).toBeNull();
    expect(screen.queryByText(/could not be read/)).toBeNull();
  });
});

describe('a shortened tool call', () => {
  const preview = '{"file_path":"src/a.ts","content":"' + 'q'.repeat(165);
  const call = toolCall('w1', { name: 'Write', status: 'ok', input: {}, inputTruncated: true, inputPreview: preview, inputSummary: 'src/a.ts', resultPreview: 'first lines of the output', resultPreviewTruncated: true, resultBytes: 3000, resultOffset: 700, offset: 100 });

  it('shows the first 200 characters of the raw JSON followed by an ellipsis, and one click shows the whole input in place', async () => {
    expect(preview).toHaveLength(200);
    logEntries = [call];
    const full = { ...call, input: { file_path: 'src/a.ts', content: 'the whole content' }, inputTruncated: false, inputPreview: undefined } as LogEntry;
    entryAnswer = async () => json(whole(full));
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: /Write/ }));
    const pre = screen.getByText((_content, node) => node?.tagName === 'PRE' && node.textContent === `${preview}${ELLIPSIS}`);
    expect(pre).toBeInTheDocument();
    expect(screen.getByText('Input (shortened)')).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Shortened: show the full input' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(await screen.findByText(/"content": "the whole content"/)).toBeInTheDocument();
    expect(entryUrls[0]).toContain('/log/entry?key=call%3Aw1&offset=100&resultOffset=700');
    expect(screen.queryByText(`${preview}${ELLIPSIS}`)).toBeNull();
    expect(screen.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('the output preview has its own note, and one click shows the whole output', async () => {
    logEntries = [call];
    entryAnswer = async () => json(whole({ ...call, input: { file_path: 'src/a.ts' }, inputTruncated: false, resultPreview: 'first lines of the output, then all the others', resultPreviewTruncated: false } as LogEntry));
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: /Write/ }));
    expect(screen.getByText('first lines of the output')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Shortened: show the full output' }));
    expect(await screen.findByText('first lines of the output, then all the others')).toBeInTheDocument();
  });

  it('a failure on the input is said on the input, with the server hint', async () => {
    logEntries = [call];
    entryAnswer = async () => json({ ok: false, error: { code: 'entry-too-large', message: 'The line is too long', hint: 'Read the transcript file itself.' } });
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: /Write/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Shortened: show the full input' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The full input could not be loaded: The line is too long. Read the transcript file itself. Click again to retry.'));
  });

  it('a call whose input was sent whole has no note', async () => {
    logEntries = [toolCall('b1', { status: 'ok', resultPreview: 'fine' })];
    entryAnswer = async () => json({});
    render(<LogViewer session={session} />);
    fireEvent.click(await screen.findByRole('button', { name: /Bash/ }));
    expect(screen.queryByRole('button', { name: /Shortened/ })).toBeNull();
  });
});

describe('a shortened text outside a log', () => {
  it('says that it cannot fetch (no session to ask), never silently', () => {
    const entry = cut(userPrompt('0.0', 'preview')) as TextEntry;
    render(<ShortenedText entry={entry} render={(text) => <p>{text}</p>} />);
    fireEvent.click(screen.getByRole('button', { name: 'Shortened: show the full text' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/does not know which session/);
  });
});

describe('a shortened message in a layout that clamps long messages', () => {
  const UUID = '11111111-0000-4000-8000-000000000001';
  const NO_CONTEXT = { isOpen: () => false, toggle: () => undefined };

  it('keeps the note out of the faded clamp, and opens the clamp with the whole text', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    const shortened = { ...cut(userPrompt('0.0', 'preview')), uuid: UUID } as LogEntry;
    entryAnswer = async () => json(whole({ ...shortened, text: 'preview and the rest', textTruncated: false } as LogEntry));
    render(
      <LogSessionContext.Provider value="s">
        <ChatLayoutProvider layout="rule" setLayout={() => undefined}>
          <ChatFrame model={describeEntry(shortened)} open={false} onToggle={() => undefined} context={NO_CONTEXT} now={5_000} highlighted={false} />
        </ChatLayoutProvider>
      </LogSessionContext.Provider>,
    );
    const clamp = document.querySelector('[data-clamped="true"]');
    expect(clamp).not.toBeNull();
    const note = await screen.findByRole('button', { name: 'Shortened: show the full text' });
    expect(clamp?.contains(note)).toBe(false);
    fireEvent.click(note);
    expect(await screen.findByText('preview and the rest')).toBeInTheDocument();
    // failed once on the macOS runner (run 46268768735, line 243) while the same test passed on 2 other OS and in earlier runs: wait for the DOM instead of reading it at once
    await waitFor(() => expect(document.querySelector('[data-clamped="true"]')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Show less' }));
    expect(screen.getByText('preview')).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('[data-clamped="true"]')).not.toBeNull());
  });
});
