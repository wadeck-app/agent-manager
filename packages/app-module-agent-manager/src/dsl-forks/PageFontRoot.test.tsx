import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { PageFontCard } from './PageFontCard.js';
import { PageFontRoot } from './PageFontRoot.js';

/** The module font (Geist) is a class on the ROOT element of a page component: no wrapper element, no global rule. A portaled dsl-ui dialog is outside the page and never inherits it. */
const FONT = 'font-am';

describe('the module font forks', () => {
  it('PageFontRoot is the root element itself: it carries the font, the data attributes and the ref, and holds the children', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <PageFontRoot elementRef={ref} data-testid="root">
        <span>child</span>
      </PageFontRoot>,
    );
    expect(container.children).toHaveLength(1);
    const root = container.firstElementChild as HTMLElement;
    expect(root).toBe(ref.current);
    expect(root.dataset['testid']).toBe('root');
    expect(root.classList.contains(FONT)).toBe(true);
    expect(root.textContent).toBe('child');
  });

  it('PageFontCard carries the font on the card root and holds the children', () => {
    const { container } = render(<PageFontCard>note</PageFontCard>);
    expect(container.children).toHaveLength(1);
    const root = container.firstElementChild as HTMLElement;
    expect(root.classList.contains(FONT)).toBe(true);
    expect(root.textContent).toBe('note');
  });
});
