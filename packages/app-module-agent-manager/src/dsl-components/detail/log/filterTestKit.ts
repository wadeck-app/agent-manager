import { screen, within } from '@testing-library/react';
import { NAME } from './filterNames.js';
import type { LogCategory } from './logFilters.js';

/** The filter bar group, or null when the bar is not shown (the popup of the header has a group of the same name, made of switches: the bar is the one made of buttons). */
export const filterBar = (): HTMLElement | null => screen.queryAllByRole('group', { name: 'Show in the log' }).find((group) => within(group).queryAllByRole('button').length > 0) ?? null;

/** The toggle button of one log family in the filter bar (found by its role and name: the dsl-ui ToggleButton takes no data attribute). */
export const filterToggle = (category: LogCategory): HTMLElement => {
  const bar = filterBar();
  if (bar === null) {
    throw new Error('The log filter bar is not shown.');
  }
  return within(bar).getByRole('button', { name: new RegExp(`^${NAME[category].label}`) });
};
