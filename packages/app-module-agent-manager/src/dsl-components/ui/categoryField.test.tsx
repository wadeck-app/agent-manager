import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { RuleCategoryDto } from '../shared.js';
import { CategoryField } from './CategoryField.js';

const rule = (name: string): RuleCategoryDto => ({ name, decision: 'deny', source: 'default', bypassable: true, hardcoded: false });
const ALL = ['zip', 'kill', 'alpha', 'git-commit-push', 'rm'].map(rule);

function Harness({ categories = ALL, onChange = () => undefined, initial = '' }: { categories?: RuleCategoryDto[]; onChange?: (name: string) => void; initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <CategoryField
      categories={categories}
      value={value}
      onChange={(name) => {
        setValue(name);
        onChange(name);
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

  it('chooses the category in one click, nothing is chosen before', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'rm' }));
    expect(onChange).toHaveBeenCalledWith('rm');
    expect(screen.getByRole('button', { name: 'rm' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'kill' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('says that git-commit-push covers commit AND push once chosen', () => {
    render(<Harness />);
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
    expect(screen.getByRole('combobox', { name: /Category/ })).toBeInTheDocument();
  });

  it('keeps the full autocomplete for the other categories', () => {
    render(<Harness />);
    expect(screen.getByRole('combobox', { name: /Category/ })).toBeInTheDocument();
  });
});
