import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PriorityControl } from './PriorityControl.js';

const after = () => screen.getByRole('button', { name: /After current step/ });
const now = () => screen.getByRole('button', { name: /Interrupt now/ });

const FILL = 'bg-[var(--color-primary-solid)]';

// A button affordance at rest: a visible outline (not a transparent one) or a fill.
const hasAffordance = (el: HTMLElement) => el.classList.contains('border-border') || el.classList.contains(FILL);

describe('PriorityControl as a toggle group of chip buttons', () => {
  it('both options are real buttons with aria-pressed, in one group', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    expect(screen.getByRole('group', { name: 'When the agent reads the message' })).toBeInTheDocument();
    expect(after().tagName).toBe('BUTTON');
    expect(after()).toHaveAttribute('aria-pressed', 'true');
    expect(now()).toHaveAttribute('aria-pressed', 'false');
  });

  it('BOTH options carry a border or a fill at rest, not only the selected one', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    expect(hasAffordance(after())).toBe(true);
    expect(hasAffordance(now())).toBe(true);
    expect(now()).not.toHaveClass('border-transparent');
  });

  it('the selected option is filled with the primary colour and differs from the other', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    expect(after().className).not.toBe(now().className);
    expect(after()).toHaveClass(FILL);
    expect(now()).not.toHaveClass(FILL);
  });

  it('armed, Interrupt now keeps its danger (red) look and the first option falls back to the resting look', () => {
    render(<PriorityControl priority="now" onChange={vi.fn()} disabled={false} />);
    expect(now()).toHaveAttribute('aria-pressed', 'true');
    // The red palette of the chip (its border is a literal shade of the palette, not a theme token).
    expect(now().className).toMatch(/border-red-\d+/);
    expect(now()).toHaveClass('text-hue-red', 'bg-hue-red-bg');
    expect(after()).toHaveAttribute('aria-pressed', 'false');
    expect(after()).not.toHaveClass(FILL);
    expect(hasAffordance(after())).toBe(true);
  });

  it('hover and focus-visible states exist on both', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    for (const el of [after(), now()]) {
      expect(el.className).toMatch(/hover:/);
      expect(el.className).toMatch(/focus-visible:ring-/);
    }
  });

  it('a locked control disables both options and keeps the faded look', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled />);
    for (const el of [after(), now()]) {
      expect(el).toBeDisabled();
      expect(el).toHaveClass('disabled:opacity-50', 'disabled:cursor-not-allowed');
    }
  });

  it('square buttons of the former 26 px height on both, no tab underline', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    for (const el of [after(), now()]) {
      expect(el).toHaveClass('rounded', '!py-1', 'text-xs');
      expect(el).not.toHaveClass('rounded-full');
      expect(el).not.toHaveClass('border-b-2');
    }
  });

  it('keeps both tooltips as the accessible description', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    expect(after()).toHaveAccessibleDescription(/after its current tool call finishes/);
    expect(now()).toHaveAccessibleDescription(/aborts the tool call/);
  });
});
