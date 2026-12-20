import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ScrollLog } from './ScrollLog.js';

describe('ScrollLog', () => {
  it('carries the log font class (the family comes from the stylesheet, no inline style)', () => {
    const { getByRole } = render(
      <ScrollLog onScroll={() => undefined} ariaLabel="log">
        x
      </ScrollLog>,
    );
    const log = getByRole('log');
    expect(log.classList.contains('am-log-font')).toBe(true);
    expect(log.getAttribute('style')).toBeNull();
  });
});
