import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { FeedHost } from '#dsl-components/detail/permissions/renderWithFeed.js';
import { render } from '@testing-library/react';
import type { PageActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { LogSessionContext } from '../LogSessionContext.js';
import { MessageImages } from './MessageImages.js';
import { clearLogImageCache } from './useLogImages.js';

type Prompt = Extract<LogEntry, { kind: 'user-prompt' }>;

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const ready = (sourcePath?: string) => ({ ok: true, sessionId: 's1', image: { mediaType: 'image/png', bytes: 70, dataBase64: PNG, ...(sourcePath === undefined ? {} : { sourcePath }) } });
const failed = (code: string, message: string, hint: string) => ({ ok: false, error: { code, message, hint } });

function prompt(count: number, patch: Partial<Prompt> = {}): Prompt {
  return { key: '100.0', offset: 100, timestamp: 1_000, kind: 'user-prompt', source: 'human', queued: false, isMeta: false, text: 'look', textTruncated: false, textBytes: 4, images: Array.from({ length: count }, () => ({ type: 'image' as const, mediaType: 'image/png', bytes: 70 })), ...patch };
}

function host(actions: PageActions, sessionId: string | null = 's1') {
  return ({ children }: { children: ReactNode }) => (
    <FeedHost actions={actions}>
      <LogSessionContext.Provider value={sessionId ?? undefined}>{children}</LogSessionContext.Provider>
    </FeedHost>
  );
}

function show(entry: Prompt, actions: PageActions, sessionId: string | null = 's1') {
  const Wrapper = host(actions, sessionId);
  return render(
    <Wrapper>
      <MessageImages entry={entry} />
    </Wrapper>,
  );
}

beforeEach(() => {
  clearLogImageCache();
  // jsdom has neither a decoder nor a canvas: the stand-ins draw nothing and say the bytes were read.
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 10, height: 10, close: () => undefined })));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ drawImage: () => undefined }) as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('MessageImages: thumbnails', () => {
  it('asks the route once per image with the offset of the message and the position, and shows one thumbnail button each', async () => {
    const readLogImage = vi.fn(async () => ready());
    show(prompt(2), { readLogImage });
    expect(await screen.findByRole('button', { name: 'Enlarge Image 1 of 2' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enlarge Image 2 of 2' })).toBeInTheDocument();
    expect(readLogImage).toHaveBeenCalledWith({ sessionId: 's1', offset: 100, index: 0 });
    expect(readLogImage).toHaveBeenCalledWith({ sessionId: 's1', offset: 100, index: 1 });
    expect(readLogImage).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/not shown/)).toBeNull();
    expect(screen.queryByText(/attached/)).toBeNull();
  });

  it('a queued message and a message from another session are drawn the same way (same entry shape)', async () => {
    const readLogImage = vi.fn(async () => ready());
    show(prompt(1, { queued: true, source: 'peer' }), { readLogImage });
    expect(await screen.findByRole('button', { name: 'Enlarge Image 1 of 1' })).toBeInTheDocument();
  });

  it('while an image is being read the box says Loading and no message of failure is shown', () => {
    show(prompt(1), { readLogImage: vi.fn(() => new Promise(() => undefined)) });
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.queryByText(/not shown/)).toBeNull();
  });

  it('does not read an image twice when the row is drawn again', async () => {
    const readLogImage = vi.fn(async () => ready());
    const first = show(prompt(1), { readLogImage });
    await screen.findByRole('button', { name: 'Enlarge Image 1 of 1' });
    first.unmount();
    show(prompt(1), { readLogImage });
    expect(await screen.findByRole('button', { name: 'Enlarge Image 1 of 1' })).toBeInTheDocument();
    expect(readLogImage).toHaveBeenCalledTimes(1);
  });
});

describe('MessageImages: an image that cannot be shown says so, one line each, with the reason and the path', () => {
  it('a message with one readable image, one the file of which is gone and one too large', async () => {
    const readLogImage = vi.fn(async ({ index }: { index: number }) => {
      if (index === 1) {
        return failed('image-not-found', 'The line holds no image number 2 of a message. Claude Code recorded this source file for it: tmp\\images\\2.png (agent-manager never opens it).', 'The transcript may have been rewritten: reload the log.');
      }
      if (index === 2) {
        return failed('image-too-large', 'This image is 9437184 bytes, over the 8388608 bytes the log shows. The transcript records no source file for it.', 'Open the file in an image viewer.');
      }
      return ready();
    });
    show(prompt(3), { readLogImage });
    expect(await screen.findByRole('button', { name: 'Enlarge Image 1 of 3' })).toBeInTheDocument();
    const gone = await screen.findByText(/Image 2 of 3 is not shown: .*tmp\\images\\2\.png.*reload the log/);
    expect(gone).toBeInTheDocument();
    expect(screen.getByText(/Image 3 of 3 is not shown: This image is 9437184 bytes.*Open the file in an image viewer\./)).toBeInTheDocument();
    // No generic count.
    expect(screen.queryByText(/image\(s\)/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Enlarge Image 2 of 3' })).toBeNull();
  });

  it('a request that fails on the way (the network) is shown with its text, never dropped', async () => {
    show(prompt(1), { readLogImage: vi.fn(async () => Promise.reject(new Error('The server refused the request. Retry later.'))) });
    expect(await screen.findByText(/Image 1 of 1 is not shown: .*Retry later/)).toBeInTheDocument();
  });

  it('bytes the browser cannot decode: the line says so and keeps the recorded path', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => Promise.reject(new Error('bad'))));
    show(prompt(1), { readLogImage: vi.fn(async () => ready('tmp\\images\\1.png')) });
    expect(await screen.findByText(/Image 1 of 1 is not shown: The browser could not decode the image.*Recorded source file: tmp\\images\\1\.png/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: /Enlarge/ })).toBeNull());
  });

  it('outside a log (no session) says why instead of showing nothing', () => {
    show(prompt(1), { readLogImage: vi.fn() }, null);
    expect(screen.getByText(/Image 1 of 1 is not shown: This view does not know which session/)).toBeInTheDocument();
  });
});

describe('MessageImages: the enlarged view', () => {
  it('opens in a dialog named after the image, closes with Escape and gives the focus back to the thumbnail', async () => {
    const user = userEvent.setup();
    show(prompt(1), { readLogImage: vi.fn(async () => ready('tmp\\images\\1.png')) });
    const thumb = await screen.findByRole('button', { name: 'Enlarge Image 1 of 1' });
    await user.click(thumb);
    const dialog = await screen.findByRole('dialog', { name: 'Image 1 of 1' });
    expect(within(dialog).getByText('tmp\\images\\1.png')).toBeInTheDocument();
    // One image: no previous or next.
    expect(within(dialog).queryByRole('button', { name: 'Next image' })).toBeNull();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(thumb).toHaveFocus();
  });

  it('the close button closes it', async () => {
    const user = userEvent.setup();
    show(prompt(1), { readLogImage: vi.fn(async () => ready()) });
    await user.click(await screen.findByRole('button', { name: 'Enlarge Image 1 of 1' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /close/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('with several images the buttons and the arrow keys go to the previous and the next, skipping an image that cannot be shown', async () => {
    const user = userEvent.setup();
    const readLogImage = vi.fn(async ({ index }: { index: number }) => (index === 1 ? failed('image-corrupt', 'The data is not a png file.', 'Reload the log.') : ready()));
    show(prompt(3), { readLogImage });
    await user.click(await screen.findByRole('button', { name: 'Enlarge Image 1 of 3' }));
    let dialog = await screen.findByRole('dialog', { name: 'Image 1 of 3' });
    expect(within(dialog).getByText('1 / 2')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Next image' }));
    dialog = await screen.findByRole('dialog', { name: 'Image 3 of 3' });
    expect(within(dialog).getByText('2 / 2')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('dialog', { name: 'Image 1 of 3' })).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(await screen.findByRole('dialog', { name: 'Image 3 of 3' })).toBeInTheDocument();
  });

  it('a thumbnail opens with the keyboard (Enter) and keeps the focus inside the dialog', async () => {
    const user = userEvent.setup();
    show(prompt(2), { readLogImage: vi.fn(async () => ready()) });
    const thumb = await screen.findByRole('button', { name: 'Enlarge Image 2 of 2' });
    thumb.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Image 2 of 2' });
    await user.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });
});
