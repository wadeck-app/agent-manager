import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ScopeFork } from './ScopeFork.js';
import { ScrollLog } from './detail/log/ScrollLog.js';
import { LOG_REPOINT } from '../commons/densityScale.js';
import { PAGE_FONT_FAMILY, scopeVariables } from '../commons/scopeVars.js';

/** The declarations of the inline style as a map (jsdom serialises custom properties and quotes as the browser does). */
function declarations(element: Element): Map<string, string> {
  const found = new Map<string, string>();
  for (const part of (element.getAttribute('style') ?? '').split(/;\s*(?![^()]*\))/)) {
    const at = part.indexOf(':');
    if (at > 0) {
      found.set(part.slice(0, at).trim(), part.slice(at + 1).trim().replaceAll('"', "'"));
    }
  }
  return found;
}

describe('ScopeFork', () => {
  it('is display: contents, so the scope adds no box, and carries the page font', () => {
    const { container } = render(<ScopeFork density="m">content</ScopeFork>);
    const wrapper = container.querySelector('.agents-scope');
    expect(wrapper).not.toBeNull();
    const style = declarations(wrapper as Element);
    expect(style.get('display')).toBe('contents');
    expect(style.get('font-family')).toBe(PAGE_FONT_FAMILY);
  });

  it.each(['s', 'm', 'ml', 'l'] as const)('sets every variable of the %s scale inline on the wrapper, and keeps data-density', (density) => {
    const { container } = render(<ScopeFork density={density}>content</ScopeFork>);
    const wrapper = container.querySelector('.agents-scope') as Element;
    expect(wrapper.getAttribute('data-density')).toBe(density);
    const style = declarations(wrapper);
    for (const [name, value] of Object.entries(scopeVariables(density))) {
      expect(style.get(name), `${density} ${name}`).toBe(value);
    }
  });
});

describe('ScrollLog', () => {
  it('re-points the page type steps at the log steps and uses the log family, inline', () => {
    const { getByRole } = render(
      <ScrollLog onScroll={() => undefined} ariaLabel="log">
        x
      </ScrollLog>,
    );
    const style = declarations(getByRole('log'));
    expect(style.get('font-family')).toBe('var(--am-log-font)');
    for (const [name, value] of Object.entries(LOG_REPOINT)) {
      expect(style.get(name), name).toBe(value);
    }
  });
});
