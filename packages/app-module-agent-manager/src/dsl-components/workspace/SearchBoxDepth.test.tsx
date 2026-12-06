import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_UI_VARIANTS } from '../logic/uiVariants.js';
import { UiVariantsContext } from '../ui/UiVariants.js';
import { SearchBox } from './SearchBox.js';

const props = { text: '', onText: () => undefined, shown: 1, total: 1, problems: [], onMove: () => undefined, onEnter: () => undefined };

describe('the search field and the depth system', () => {
  it('is on level 2 (one level deeper than its row) with a step, and on none for Current', () => {
    const { unmount } = render(<SearchBox {...props} />);
    expect(screen.getByRole('textbox', { name: /Search agents/ })).not.toHaveAttribute('data-depth');
    unmount();
    render(
      <UiVariantsContext.Provider value={{ ...DEFAULT_UI_VARIANTS, depthStep: 'step-8' }}>
        <SearchBox {...props} />
      </UiVariantsContext.Provider>,
    );
    expect(screen.getByRole('textbox', { name: /Search agents/ })).toHaveAttribute('data-depth', '2');
  });
});
