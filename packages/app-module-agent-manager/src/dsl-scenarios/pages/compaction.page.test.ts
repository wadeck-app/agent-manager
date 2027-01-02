import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMPACTION_ID } from '../data/compactionData.js';
import { mountPage } from './pageHarness.js';

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('a compaction in the log of the real page', () => {
  it('is ONE row per compaction, the lines it replaces are one click away, the summary is never a "You" message', async () => {
    const user = userEvent.setup();
    mountPage('compaction', { search: `?session=${COMPACTION_ID}` });
    const rows = await screen.findAllByText('Compaction');
    // A manual /compact and an automatic compaction.
    expect(rows).toHaveLength(2);
    expect(screen.getByText('manual, 135k to 18k tokens, 48 s')).toBeInTheDocument();
    expect(screen.getByText('auto, 469k to 25k tokens, 1 m 4 s')).toBeInTheDocument();
    for (const label of ['Command caveat', 'Command /compact', 'Command output', 'Compaction summary']) {
      expect(screen.queryByText(label)).toBeNull();
    }
    // The two messages of the person around them, and no third "You" made of a summary.
    expect(screen.getAllByText('You')).toHaveLength(2);
    await user.click(rows[0]!);
    for (const label of ['Command caveat', 'Command /compact', 'Command output', 'Compaction summary']) {
      expect(await screen.findByText(label)).toBeInTheDocument();
    }
  });
});
