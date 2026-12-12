import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Checkbox } from '@wadeck-app/dsl-ui';

describe('the checkbox of a row (dsl-ui Checkbox)', () => {
  it('is a named checkbox that is not checked', () => {
    render(<Checkbox aria-label="Select x" checked={false} onChange={() => undefined} />);
    expect(screen.getByRole('checkbox', { name: 'Select x' })).not.toBeChecked();
  });

  it('reflects checked and indeterminate', () => {
    const checked = render(<Checkbox aria-label="a" checked onChange={() => undefined} />);
    expect(screen.getByRole('checkbox', { name: 'a' })).toBeChecked();
    checked.unmount();
    render(<Checkbox aria-label="b" checked={false} indeterminate onChange={() => undefined} />);
    expect(screen.getByRole('checkbox', { name: 'b' })).toBePartiallyChecked();
  });
});
