import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

afterEach(() => vi.unstubAllGlobals());

describe('the reply box while the batch bar is open ("batch-writes" scenario, one session open, several selected)', () => {
  it('is not lifted, padded or resized by the bar: the pane holds no reserve and the bar publishes none', async () => {
    const user = userEvent.setup();
    const page = mountPage('batch-writes');
    await user.click(await screen.findByText('Batch: alpha'));
    await screen.findByPlaceholderText(/Message the agent/);
    await user.click(screen.getByRole('button', { name: 'Selection mode' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Batch: beta (queued)' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Select Batch: gamma (refuses)' }));
    expect(await screen.findByRole('toolbar', { name: 'Actions on the selected sessions' })).toBeInTheDocument();
    // The bar floats over the page: nothing of the detail pane is padded by a variable it would set, (the bar is a fixed portal in the body).
    expect(document.documentElement.style.getPropertyValue('--dsl-bottom-reserve')).toBe('');
    expect(page.container.querySelector('[data-detail-reserve]')).toBeNull();
  });
});
