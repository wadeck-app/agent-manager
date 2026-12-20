import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ScrollLog } from './ScrollLog.js';
import { LOG_REPOINT } from '@/commons/densityScale.js';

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
