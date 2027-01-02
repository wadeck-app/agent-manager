import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { row } from '#commons/situations/sessions.js';
import { GroupHeaderEnd } from '../custom/GroupHeaderEnd.js';
import { TimeInState } from './TimeInState.js';

const NOW = 100_000_000;

/*
 * jsdom has no layout: the alignment is checked on its cause. The age sits in its own column box whatever its text (even none), and the end of a group header is always
 * two columns, the settings first and the state after, so a header without a state keeps the empty slot (the real x are measured with agent-browser).
 */
describe('the age column of a row', () => {
  it.each([
    ['a short age', NOW - 4 * 60_000, '4m'],
    ['the widest ages', NOW - 30_000, '<1m'],
    ['hours', NOW - 18 * 3_600_000, '18h'],
    ['days', NOW - 99 * 86_400_000, '99d'],
  ])('holds %s inside its column box', (_name, at, text) => {
    const { container } = render(<TimeInState session={row({ statusUpdatedAt: at })} now={NOW} />);
    const column = container.querySelector('[data-time-column]');
    expect(column).not.toBeNull();
    expect(column?.querySelector('[data-herdr-age]')?.textContent).toBe(text);
  });

  it('keeps its column box when the registry gives no time', () => {
    const { container } = render(<TimeInState session={row({ statusUpdatedAt: undefined })} now={NOW} />);
    expect(container.querySelector('[data-time-column] [data-herdr-age-empty]')).not.toBeNull();
  });
});

describe('the end of a group header', () => {
  const settings = <button type="button">cog</button>;

  it.each([
    ['without a state', undefined],
    ['with a state', 'working' as const],
  ])('is the settings column then the state column, %s', (_name, rollup) => {
    const { container } = render(<GroupHeaderEnd settings={settings} rollup={rollup} />);
    const columns = [...container.querySelectorAll('[data-group-header-end] [data-status-column]')];
    expect(columns).toHaveLength(2);
    expect(columns[0]?.querySelector('button')).not.toBeNull();
    expect(columns[1]?.querySelector('[data-rollup-light]') !== null).toBe(rollup !== undefined);
  });

  it('keeps the settings column when the group has no settings (Ungrouped)', () => {
    const { container } = render(<GroupHeaderEnd settings={null} rollup="needs-you" />);
    const columns = container.querySelectorAll('[data-group-header-end] [data-status-column]');
    expect(columns).toHaveLength(2);
    expect(columns[0]?.children).toHaveLength(0);
    expect(columns[1]?.querySelector('[data-rollup-light="needs-you"]')).not.toBeNull();
  });
});
