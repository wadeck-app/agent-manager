import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SearchBox } from './SearchBox.js';

const props = { text: '', onText: () => undefined, shown: 1, total: 1, problems: [], onMove: () => undefined, onEnter: () => undefined };

describe('the search field and the depth system', () => {
  it('is on level 2 (one level deeper than its row), through a static attribute', () => {
    render(<SearchBox {...props} />);
    expect(screen.getByRole('textbox', { name: /Search agents/ })).toHaveAttribute('data-depth', '2');
  });
});
