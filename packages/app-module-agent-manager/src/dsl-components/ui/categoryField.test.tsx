import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { RuleCategoryDto } from '../shared.js';
import { CategoryField } from './CategoryField.js';

const rule = (name: string): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false });
const ALL = ['zip', 'kill', 'alpha', 'git-commit-push', 'rm'].map(rule);

function Harness({ categories = ALL, onChange = () => undefined, initial = [], max }: { categories?: RuleCategoryDto[]; onChange?: (names: string[]) => void; initial?: string[]; max?: number }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <CategoryField
      categories={categories}
      value={value}
      max={max}
      onChange={(names) => {
        setValue(names);
        onChange(names);
      }}
    />
  );
}

describe('CategoryField quick choices', () => {
  it('shows git-commit-push, rm, kill first in that fixed order, whatever the list order', () => {
    render(<Harness />);
    const group = screen.getByRole('group', { name: 'Most used categories' });
    expect(Array.from(group.querySelectorAll('button')).map((button) => button.textContent)).toEqual(['git-commit-push', 'rm', 'kill']);
  });

  it('each click adds or removes ONE category: several can be on at once, nothing is chosen before', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'rm' }));
    expect(onChange).toHaveBeenLastCalledWith(['rm']);
    fireEvent.click(screen.getByRole('button', { name: 'kill' }));
    expect(onChange).toHaveBeenLastCalledWith(['rm', 'kill']);
    expect(screen.getByRole('button', { name: 'rm' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'kill' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'git-commit-push' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'rm' }));
    expect(onChange).toHaveBeenLastCalledWith(['kill']);
    expect(screen.getByRole('button', { name: 'rm' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('says what git-commit-push covers once it is among the chosen ones', () => {
    render(<Harness />);
    expect(screen.queryByText(/git commit and git push/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'rm' }));
    expect(screen.queryByText(/git commit and git push/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'git-commit-push' }));
    expect(screen.getByText(/git commit and git push/i)).toBeInTheDocument();
  });

  it('leaves out a quick category the plugin does not offer (never shown as an unavailable grant)', () => {
    render(<Harness categories={[rule('rm'), rule('alpha')]} />);
    expect(screen.queryByRole('button', { name: 'kill' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'git-commit-push' })).toBeNull();
    expect(screen.getByRole('button', { name: 'rm' })).toBeInTheDocument();
  });

  it('shows no quick row when none of the three is on offer; the full list stays', () => {
    render(<Harness categories={[rule('alpha')]} />);
    expect(screen.queryByRole('group', { name: 'Most used categories' })).toBeNull();
    expect(screen.getByRole('combobox', { name: /category/i })).toBeInTheDocument();
  });
});

describe('CategoryField full list and selection', () => {
  it('a category picked in the searchable list is ADDED to the selection and leaves the list', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} initial={['rm']} />);
    const input = screen.getByRole('combobox', { name: /category/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'alp' } });
    fireEvent.click(screen.getByRole('option', { name: /alpha/ }));
    expect(onChange).toHaveBeenLastCalledWith(['rm', 'alpha']);
    // The one already chosen is not offered again; the picked one is no more.
    fireEvent.keyDown(screen.getByRole('combobox', { name: /category/i }), { key: 'ArrowDown' });
    const names = screen.queryAllByRole('option').map((option) => option.textContent ?? '');
    expect(names.some((name) => name.startsWith('rm:'))).toBe(false);
    expect(names.some((name) => name.startsWith('alpha:'))).toBe(false);
    expect(names.some((name) => name.startsWith('zip:'))).toBe(true);
  });

  it('the chosen categories are removable items, in the order chosen; the quick toggles and the tags are the one selection', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} initial={['zip', 'rm']} />);
    const group = screen.getByRole('group', { name: 'Chosen categories' });
    expect(within(group).getByText('zip')).toBeInTheDocument();
    expect(within(group).getByText('rm')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'rm' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(group).getByRole('button', { name: 'Remove zip' }));
    expect(onChange).toHaveBeenLastCalledWith(['rm']);
    expect(within(screen.getByRole('group', { name: 'Chosen categories' })).queryByText('zip')).toBeNull();
  });

  it('no tag row while nothing is chosen', () => {
    render(<Harness />);
    expect(screen.queryByRole('group', { name: 'Chosen categories' })).toBeNull();
  });

  it('at the cap nothing more can be added: the other toggles and the list are off, a sentence says why, and a chosen one can still be removed', () => {
    render(<Harness max={2} initial={['rm', 'zip']} />);
    expect(screen.getByText('At most 2 categories per request: remove one to add another.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'kill' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'git-commit-push' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'rm' })).not.toBeDisabled();
    expect(screen.getByRole('combobox', { name: /category/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove zip' }));
    expect(screen.queryByText(/At most 2 categories/)).toBeNull();
    expect(screen.getByRole('button', { name: 'kill' })).not.toBeDisabled();
  });
});
