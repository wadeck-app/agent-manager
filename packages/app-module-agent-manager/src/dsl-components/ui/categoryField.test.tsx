import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    const group = screen.getByRole('group', { name: 'Categories' });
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

  it('what a quick chip covers is in its tooltip (git-commit-push, rm, kill), never as a standing line', () => {
    render(<Harness initial={['git-commit-push']} />);
    // The text exists only as the description of the chip (role tooltip, read by assistive technology), not as a line of the field.
    expect(screen.getByText(/git commit and git push/i).closest('[role="tooltip"]')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'git-commit-push' })).toHaveAccessibleDescription(/git commit and git push/i);
    expect(screen.getByRole('button', { name: 'rm' })).toHaveAccessibleDescription(/delete files/i);
    expect(screen.getByRole('button', { name: 'kill' })).toHaveAccessibleDescription(/end processes/i);
  });

  it('leaves out a quick category the plugin does not offer (never shown as an unavailable grant)', () => {
    render(<Harness categories={[rule('rm'), rule('alpha')]} />);
    expect(screen.queryByRole('button', { name: 'kill' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'git-commit-push' })).toBeNull();
    expect(screen.getByRole('button', { name: 'rm' })).toBeInTheDocument();
  });

  it('shows no quick row when none of the three is on offer; the full list stays', () => {
    render(<Harness categories={[rule('alpha')]} />);
    expect(screen.queryByRole('group', { name: 'Categories' })).toBeNull();
    expect(screen.getByRole('combobox', { name: /category/i })).toBeInTheDocument();
  });
});

// The list is the one of dsl-ui FieldAutocomplete (DSL-119, AGENT-96): each way a user expects to close it has a test here, so a regression of the library shows in this module.
describe('CategoryField list closing paths', () => {
  const openList = (): HTMLElement => {
    const input = screen.getByRole('combobox', { name: /category/i });
    fireEvent.focus(input);
    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
    return input;
  };

  it('opens on focus with the whole list and shows a chevron that says it can hide the options', () => {
    render(<Harness />);
    expect(screen.getByRole('button', { name: 'Show options' })).toBeInTheDocument();
    openList();
    expect(screen.getByRole('button', { name: 'Hide options' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('a pick closes the list, adds the chip and leaves the field empty', () => {
    render(<Harness />);
    const input = openList();
    fireEvent.click(screen.getByRole('option', { name: /alpha/ }));
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(within(screen.getByRole('group', { name: 'Categories' })).getByText('alpha')).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  it('Escape closes the list', () => {
    render(<Harness />);
    fireEvent.keyDown(openList(), { key: 'Escape' });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });

  it('a press outside the list closes it', async () => {
    render(
      <>
        <button type="button">elsewhere</button>
        <Harness />
      </>,
    );
    openList();
    // The library listens to the document from the next tick on (Radix dismissable layer): wait one tick, as a user does.
    await new Promise((resolve) => setTimeout(resolve, 20));
    await userEvent.setup().click(screen.getByRole('button', { name: 'elsewhere' }));
    await waitFor(() => expect(screen.queryAllByRole('option')).toHaveLength(0));
  });

  it('leaving the field (blur by Tab) closes the list', async () => {
    render(<Harness />);
    const input = openList();
    input.focus();
    fireEvent.keyDown(input, { key: 'Tab' });
    fireEvent.blur(input);
    fireEvent.focusIn(screen.getByRole('button', { name: 'rm' }));
    await waitFor(() => expect(screen.queryAllByRole('option')).toHaveLength(0));
  });

  // DSL-122 (dsl-ui 727): after Escape the field keeps the focus, and a click on it must open the list again.
  it('a click on the field that still has the focus reopens the list after Escape', async () => {
    render(<Harness />);
    const input = openList();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    await userEvent.setup().click(input);
    await waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(0));
  });

  it('the chevron hides the list, and shows it again', () => {
    render(<Harness />);
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Hide options' }));
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show options' }));
    expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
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

  it('EACH chosen name is shown ONCE: a quick one is its pressed chip, another one is a removable chip after the quick ones in the same row', () => {
    const onChange = vi.fn();
    const { container } = render(<Harness onChange={onChange} initial={['zip', 'rm', 'alpha']} />);
    const group = screen.getByRole('group', { name: 'Categories' });
    // Order of the row: the quick ones (fixed order), then the others in the order chosen.
    expect(group.textContent?.replace(/Covers [^.]*\.|Delete files\.|End processes\./g, '')).toBe('git-commit-pushrmkillzipalpha');
    expect(screen.getByRole('button', { name: 'rm' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['zip', 'rm', 'alpha']) {
      expect((container.textContent ?? '').split(name).length - 1).toBe(1);
    }
    expect(screen.queryByRole('group', { name: 'Chosen categories' })).toBeNull();
    expect(screen.queryByText('Most used')).toBeNull();
    fireEvent.click(within(group).getByRole('button', { name: 'Remove zip' }));
    expect(onChange).toHaveBeenLastCalledWith(['rm', 'alpha']);
    expect(within(screen.getByRole('group', { name: 'Categories' })).queryByText('zip')).toBeNull();
  });

  it('with no quick category on offer the row exists only once something is chosen', () => {
    const first = render(<Harness categories={[rule('alpha')]} />);
    expect(screen.queryByRole('group', { name: 'Categories' })).toBeNull();
    first.unmount();
    render(<Harness categories={[rule('alpha')]} initial={['alpha']} />);
    expect(within(screen.getByRole('group', { name: 'Categories' })).getByText('alpha')).toBeInTheDocument();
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
