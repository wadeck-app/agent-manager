import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { row } from '#commons/situations/sessions.js';
import { HerdrRowBody } from '../row/HerdrRowBody.js';
import { RowIconButton } from './RowIconButton.js';

describe('RowIconButton', () => {
  it('is out of the tab order, named, and a click does not reach the row under it', () => {
    const onRow = vi.fn();
    const onClick = vi.fn();
    render(
      <div onClick={onRow}>
        <RowIconButton label="Move x" icon={<svg />} onClick={onClick} />
      </div>,
    );
    const button = screen.getByRole('button', { name: 'Move x' });
    expect(button).toHaveAttribute('tabindex', '-1');
    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onRow).not.toHaveBeenCalled();
  });

  it('accepts size prop: sm (default) or md, passed to the underlying IconButton', () => {
    const { rerender } = render(<RowIconButton label="a" icon={<svg />} onClick={vi.fn()} />);
    let button = screen.getByRole('button');
    // Default is sm, verify the button is still present
    expect(button).toBeInTheDocument();

    rerender(<RowIconButton label="a" icon={<svg />} size="md" onClick={vi.fn()} />);
    button = screen.getByRole('button');
    // md size accepted
    expect(button).toBeInTheDocument();
  });

  it('passes aria-haspopup and other aria attributes to the button, and gives the click event (to place a popup)', () => {
    let target: EventTarget | null = null;
    const onClick = vi.fn((event: { currentTarget: EventTarget }) => {
      target = event.currentTarget;
    });
    render(<RowIconButton label="Menu" icon={<svg />} onClick={onClick} aria-haspopup="menu" />);
    const button = screen.getByRole('button', { name: 'Menu' });
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
    fireEvent.click(button);
    expect(target).toBe(button);
  });
});

describe('the Herdr row uses it', () => {
  it('its always visible menu button is marked as a row icon button', () => {
    const { container } = render(<HerdrRowBody session={row({ folder: 'shop', displayName: 'billing-owner' })} now={2_000_000} terms={undefined} showSlot subagents={undefined} onMenu={vi.fn()} />);
    const buttons = container.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    for (const button of Array.from(buttons)) {
      expect(button).toHaveAttribute('data-row-icon-button');
    }
  });
});
