import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ownedDto, ownedRow } from '@/commons/situations/sessions.js';
import { OwnedNotices } from './OwnedNotices.js';

const STDERR = 'Error: out of memory\n    at heap (a.js:1)\n\n    at very-long-frame-without-any-space-that-must-wrap-instead-of-widening-the-banner';

function drawExited(stderrTail: string) {
  const dto = ownedDto({ status: 'exited', state: 'exited', resumable: true, exit: { cause: 'crashed', code: 1, signal: null, by: 'self', stderrTail, at: 5 } });
  return render(<OwnedNotices session={ownedRow({ ownedState: 'exited', alive: false, state: 'ended' })} dto={dto} resumable={true} readError="" bg={false} />);
}

describe('OwnedNotices: the stderr of an ended session', () => {
  it('shows the text whole, with its line breaks and spaces, in one element', () => {
    drawExited(STDERR);
    const shown = screen.getByText((_content, element) => element?.textContent === STDERR && element.children.length === 0);
    expect(shown).toBeInTheDocument();
  });

  it('puts the text in a named scroll pane', () => {
    const { container } = drawExited(STDERR);
    const pane = container.querySelector('[data-stderr-tail]') as HTMLElement;
    expect(pane).toBeTruthy();
    expect(pane).toHaveAttribute('aria-label', 'Error output of the process');
    expect(pane).toHaveTextContent('out of memory');
  });

  it('shows nothing for an empty stderr', () => {
    const { container } = drawExited('');
    expect(container.querySelector('[data-stderr-tail]')).toBeNull();
    expect(screen.queryByText(/out of memory/)).toBeNull();
  });
});
