import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** A route ("GET /x"), a header of the module, a threat-model id: words of a script, never of a person. */
const SCRIPT_WORDS = /\b(?:GET|POST|PUT|DELETE) \/[a-z:{]|X-Agent-Manager|Sec-Fetch|\bT-\d{2}\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    // testFetch.ts is a test helper (its keys are routes); every other .ts/.tsx that is not a test is product code.
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && name !== 'testFetch.ts' ? [path] : [];
  });
}

/** The string literals of a file (single, double or back quote), comments left out. */
function literals(code: string): string[] {
  const noComments = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  return [...noComments.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((match) => match[1] ?? match[2] ?? match[3] ?? '');
}

describe('messages meant for people', () => {
  it('no string of the page names a route, a header of the module or a threat-model id (those are for scripts)', () => {
    const found: string[] = [];
    for (const file of sourceFiles(join(__dirname))) {
      for (const text of literals(readFileSync(file, 'utf8'))) {
        if (SCRIPT_WORDS.test(text)) {
          found.push(`${file.slice(__dirname.length + 1)}: ${text.slice(0, 100)}`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});
