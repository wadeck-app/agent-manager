import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { focusByKeyboard, liveTooltip } from '../status/liveTooltip.js';
import { INTERRUPT_WARNING, PriorityControl } from './PriorityControl.js';

const after = () => screen.getByRole('radio', { name: /After current step/ });
const now = () => screen.getByRole('radio', { name: /Interrupt now/ });

describe('PriorityControl as a dsl-ui SegmentedControl', () => {
  it('both options are radios in one named radio group, the chosen one is checked', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    expect(screen.getByRole('radiogroup', { name: 'When the agent reads the message' })).toBeInTheDocument();
    expect(after()).toBeChecked();
    expect(now()).not.toBeChecked();
  });

  it('armed, Interrupt now is the checked one and the first option is not', () => {
    render(<PriorityControl priority="now" onChange={vi.fn()} disabled={false} />);
    expect(now()).toBeChecked();
    expect(after()).not.toBeChecked();
  });

  it('a click asks for the clicked choice', async () => {
    const onChange = vi.fn();
    render(<PriorityControl priority="next" onChange={onChange} disabled={false} />);
    await userEvent.click(now());
    expect(onChange).toHaveBeenLastCalledWith('now');
    await userEvent.click(after());
    expect(onChange).toHaveBeenLastCalledWith('next');
  });

  it('a locked control disables both options', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled />);
    expect(after()).toBeDisabled();
    expect(now()).toBeDisabled();
  });

  // The dsl-ui SegmentedControl does not forward aria-describedby: the warning is a tooltip (hover and keyboard focus), not an accessible description of the radios.
  it('the warning of the interruption opens as a tooltip on keyboard focus of an option', () => {
    render(<PriorityControl priority="next" onChange={vi.fn()} disabled={false} />);
    focusByKeyboard(now());
    expect(liveTooltip()).toHaveTextContent(INTERRUPT_WARNING);
  });
});
