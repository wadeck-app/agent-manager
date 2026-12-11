import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageNote } from './PageNote.js';

describe('PageNote', () => {
  it('shows its text as the one run of a card, inside the module scope', () => {
    const { container } = render(<PageNote text="Fed by the registry." />);
    const note = screen.getByText('Fed by the registry.');
    expect(container.firstElementChild).toContainElement(note);
    expect(container.textContent).toBe('Fed by the registry.');
  });
});
