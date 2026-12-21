import { describe, expect, it } from 'vitest';
import { MAX_BOOKMARKS, parseBookmarks, toggleBookmark, type Bookmark } from './bookmarks.js';

describe('toggleBookmark', () => {
  it('numbers a new mark with the lowest free number and removes a marked message', () => {
    const first = toggleBookmark([], 'a', 'one').list;
    const second = toggleBookmark(first, 'b', 'two').list;
    expect(second.map((bookmark) => [bookmark.number, bookmark.key])).toEqual([[1, 'a'], [2, 'b']]);
    const withoutFirst = toggleBookmark(second, 'a', 'one').list;
    expect(toggleBookmark(withoutFirst, 'c', 'three').list.map((bookmark) => [bookmark.number, bookmark.key])).toEqual([[1, 'c'], [2, 'b']]);
  });

  it('refuses a tenth mark and says why, without changing the list', () => {
    const full: Bookmark[] = Array.from({ length: MAX_BOOKMARKS }, (_unused, index) => ({ number: index + 1, key: `k${index}`, line: 'x' }));
    const result = toggleBookmark(full, 'extra', 'y');
    expect(result.list).toEqual(full);
    expect(result.problem).toMatch(/remove one/);
  });
});

describe('parseBookmarks', () => {
  it('reads what was stored', () => {
    expect(parseBookmarks('[{"number":2,"key":"k","line":"hello"}]').list).toEqual([{ number: 2, key: 'k', line: 'hello' }]);
    expect(parseBookmarks(null)).toEqual({ list: [] });
  });

  it('says a stored value it cannot read, instead of showing an empty list in silence', () => {
    expect(parseBookmarks('{oops').problem).toMatch(/could not be read/);
    expect(parseBookmarks('[{"number":12,"key":"k","line":"x"}]').problem).toMatch(/unexpected shape/);
  });
});
