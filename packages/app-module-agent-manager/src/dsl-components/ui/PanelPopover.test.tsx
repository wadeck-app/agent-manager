import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PanelPopover } from './PanelPopover.js';

describe('PanelPopover', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('names the library dialog with its label and the library does not warn about a missing ariaLabel', () => {
    // The library reports a Popover without ariaLabel once per page through console.warn; every popover of the module goes through PanelPopover.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    render(
      <PanelPopover trigger={<button type="button">More</button>} open onOpenChange={() => undefined} label="More options" focusOnOpen="button" className="p-2">
        <button type="button">Inside</button>
      </PanelPopover>,
    );
    expect(screen.getByRole('dialog', { name: 'More options' })).toBeInTheDocument();
    const about = warn.mock.calls.filter((call) => String(call[0]).includes('ariaLabel'));
    expect(about).toEqual([]);
  });
});
