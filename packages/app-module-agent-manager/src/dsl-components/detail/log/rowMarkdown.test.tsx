import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { assistantText } from './entryFixtures.js';
import { describeEntry } from './rowModel.js';

const UUID = '22222222-0000-4000-8000-000000000001';

/** The body of an assistant message as the log draws it (the row model, not the library component alone: what the page really shows). */
function renderAssistant(text: string) {
  const entry = { ...assistantText('a1', text), uuid: UUID } as ReturnType<typeof assistantText>;
  return render(<>{describeEntry(entry).body?.({ isOpen: () => false, toggle: () => undefined })}</>);
}

describe('assistant text markdown: the safety rules', () => {
  it('shows raw HTML as text, never as elements', () => {
    const { container } = renderAssistant('<script>alert(1)</script> and <img src=x onerror=alert(2)> <b>bold</b>');
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script>');
  });

  it('keeps a single newline as a line break (agent messages are written line by line)', () => {
    const { container } = renderAssistant('first line\nsecond line\nthird line');
    const paragraph = container.querySelector('p')!;
    // dsl-ui 499 `breaks`: the newlines stay in the text and the paragraph keeps them with pre-wrap (no br).
    expect(paragraph.className).toMatch(/whitespace-pre/);
    expect(paragraph.textContent).toBe('first line\nsecond line\nthird line');
  });

  it('a blocked link shows its address as text, so the reader can see what was refused', () => {
    const { container } = renderAssistant('[click](javascript:alert(1))');
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('javascript:alert(1)');
  });

  it('does not load markdown images: the alt text stands in', () => {
    const { container } = renderAssistant('![a cat](https://example.com/cat.png)');
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('a cat');
  });

  it('blocks javascript, data, file and scheme-less http links: no anchor with that address', () => {
    const { container } = renderAssistant('[click](javascript:alert(1)) [d](data:text/html,x) [f](file:///etc/passwd) [h](http:foo) [j](JaVaScRiPt:alert(1))');
    expect(container.querySelector('a')).toBeNull();
    expect(container.innerHTML).not.toMatch(/href=/i);
    expect(container.textContent).toContain('click');
  });

  it('opens http, https and mailto links in a new tab with noopener noreferrer', () => {
    renderAssistant('see [the docs](https://example.com/docs), [mail](mailto:a@b.c) or https://example.org/x.');
    const docs = screen.getByRole('link', { name: 'the docs' });
    expect(docs).toHaveAttribute('href', 'https://example.com/docs');
    expect(docs).toHaveAttribute('target', '_blank');
    expect(docs.getAttribute('rel')).toContain('noopener');
    expect(docs.getAttribute('rel')).toContain('noreferrer');
    expect(screen.getByRole('link', { name: 'mail' })).toHaveAttribute('href', 'mailto:a@b.c');
    expect(screen.getByRole('link', { name: 'https://example.org/x' })).toHaveAttribute('href', 'https://example.org/x');
  });

  it('renders headings, lists, nested lists, code blocks with a copy button and tables', () => {
    const text = ['# Title', '', '- one', '  - nested', '- two', '', '1. first', '2. second', '', '```ts', 'const a = <b>1</b>;', '```', '', '| a | b |', '| - | - |', '| 1 | 2 |'].join('\n');
    const { container } = renderAssistant(text);
    expect(screen.getByRole('heading', { level: 1, name: 'Title' })).toBeInTheDocument();
    expect(container.querySelectorAll('ul')).toHaveLength(2);
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
    expect(container.querySelector('pre')?.textContent).toContain('const a = <b>1</b>;');
    expect(container.querySelector('pre b')).toBeNull();
    expect(screen.getByRole('button', { name: /^Copy/ })).toBeInTheDocument();
    expect(container.querySelectorAll('td')).toHaveLength(2);
  });

  it('keeps an unclosed code fence as code', () => {
    const { container } = renderAssistant('```\nunfinished');
    expect(container.querySelector('pre')?.textContent).toContain('unfinished');
  });

  it('does not turn snake_case words into emphasis', () => {
    const { container } = renderAssistant('use my_var_name and other_thing');
    expect(container.querySelector('em')).toBeNull();
  });
});

describe('assistant text markdown: known differences with the former renderer', () => {
  it('headings are real h elements (the former ones were p with role heading)', () => {
    const { container } = renderAssistant('## Section');
    expect(container.querySelector('h2')?.textContent).toBe('Section');
  });
});
