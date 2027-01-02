import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLogImageCache } from '#dsl-components/detail/log/body/useLogImages.js';
import { IMAGES_ID } from '../data/imagesData.js';
import { mountPage } from './pageHarness.js';

beforeEach(() => {
  clearLogImageCache();
  // jsdom has neither a decoder nor a canvas.
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 48, height: 32, close: () => undefined })));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ drawImage: () => undefined }) as unknown as CanvasRenderingContext2D);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The strict shell: a refusal gives the page ONLY its top-level `message`, as live (the lenient default also reads the nested error, which hid this).
// The first mount of the page in a file is the cold one (imports, then the mock reads and the 0-500 ms jitter): CI (ubuntu) did not find the first thumbnail within the 1 s default of findBy, while it passes locally. Not reproduced here: the wait is longer, not the cause proven.
const COLD = { timeout: 10_000 };
const open = () => mountPage('log-images', { search: `?session=${IMAGES_ID}`, strictShell: true });

describe('the "log-images" scenario holds every state of the images of a message, on the real page', () => {
  it('a message with 3 images: one thumbnail, then one line per image that cannot be shown, with the reason and the path or what to do', async () => {
    open();
    expect(await screen.findByRole('button', { name: 'Enlarge Image 1 of 3' }, COLD)).toBeInTheDocument();
    expect(await screen.findByText(/Image 2 of 3 is not shown: .*holds no image number 2.*%TEMP%\\claude\\.*reload the log/, undefined, COLD)).toBeInTheDocument();
    expect(await screen.findByText(/Image 3 of 3 is not shown: This image is 9437184 bytes, over the 8388608 bytes.*Open the file in an image viewer/, undefined, COLD)).toBeInTheDocument();
    expect(screen.queryByText(/image\(s\)/)).toBeNull();
  });

  it('the queued message has two thumbnails, opens in a dialog and walks with the arrow keys', async () => {
    const user = userEvent.setup();
    open();
    await screen.findByRole('button', { name: 'Enlarge Image 1 of 2' }, COLD);
    await user.click(screen.getByRole('button', { name: 'Enlarge Image 1 of 2' }));
    const dialog = await screen.findByRole('dialog', { name: 'Image 1 of 2' });
    expect(within(dialog).getByText('1 / 2')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('dialog', { name: 'Image 2 of 2' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('one image is HELD in the loading state: its answer never comes, the others have answered', async () => {
    open();
    await screen.findByText(/Image 3 of 3 is not shown/, undefined, COLD);
    expect(screen.getAllByRole('status', { name: 'Loading' })).toHaveLength(1);
    expect(screen.queryByText(/Image 1 of 1 is not shown/)).toBeNull();
  });
});
