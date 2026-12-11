import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Checkbox } from '@wadeck-app/dsl-ui';

describe('the checkbox of a row (dsl-ui Checkbox)', () => {
  it('keeps a native checkbox input with its aria-label', () => {
    const { container } = render(<Checkbox aria-label="Select x" checked={false} onChange={() => undefined} />);
    const input = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(input?.getAttribute('aria-label')).toBe('Select x');
    expect(input?.checked).toBe(false);
  });

  it('reflects checked and indeterminate on the input', () => {
    const checked = render(<Checkbox aria-label="a" checked onChange={() => undefined} />);
    expect(checked.container.querySelector('input')?.checked).toBe(true);
    checked.unmount();
    const some = render(<Checkbox aria-label="b" checked={false} indeterminate onChange={() => undefined} />);
    expect(some.container.querySelector('input')?.indeterminate).toBe(true);
  });
});
