import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountPage } from './pageHarness.js';

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('the scenario "row-end-columns" on the real page', () => {
  it('every group header ends with two columns (settings, then state), the state slot of the empty group stays', async () => {
    const { container } = mountPage('row-end-columns');
    await waitFor(() => expect(container.querySelectorAll('[data-group-header-end]').length).toBeGreaterThanOrEqual(4));
    const ends = [...container.querySelectorAll('[data-group-header-end]')];
    for (const end of ends) {
      expect(end.querySelectorAll('[data-status-column]')).toHaveLength(2);
      // The settings column first: nothing of the state column is before it.
      const [settings, state] = [...end.querySelectorAll<HTMLElement>('[data-status-column]')];
      expect(settings?.compareDocumentPosition(state as HTMLElement)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  it('every row of the open group has its age in the fixed column, whatever its length', async () => {
    const { container } = mountPage('row-end-columns');
    await screen.findByText('Ninety-nine days');
    const ages = [...container.querySelectorAll('[data-session-id] [data-time-column] [data-herdr-age]')];
    expect(ages.length).toBeGreaterThanOrEqual(5);
    expect(ages.map((age) => age.textContent)).toEqual(expect.arrayContaining(['<1m', '44m', '16h', '18h', '99d']));
  });
});
