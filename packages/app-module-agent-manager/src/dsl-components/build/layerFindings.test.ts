import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { dslLibRules } from '@wadeck-app/dsl-renderer/violations';

/*
 * The findings of the layer rules of dsl-renderer (the same ones `app-core-cli check` runs) can only go down.
 * layerFindings.json holds the count per rule: this test fails when a count goes UP (new code that breaks a rule) and when it went DOWN without the
 * number being lowered (so the gain cannot be lost). When a rule reaches 0 it stays at 0: the module then passes `check` and can be registered.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIMITS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'layerFindings.json');

function walk(dir: string, found: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, found);
    } else if (/\.(tsx?|css)$/.test(entry.name)) {
      found.push(full);
    }
  }
  return found;
}

describe('layer findings of the module', () => {
  const limits = JSON.parse(fs.readFileSync(LIMITS, 'utf8')) as Record<string, number>;
  const files = walk(ROOT);

  it('has a limit for every rule of the renderer, and no limit for a rule that does not exist', () => {
    expect(Object.keys(limits).sort()).toEqual(dslLibRules.map((rule) => rule.id).sort());
  });

  it.each(dslLibRules.map((rule) => [rule.id, rule] as const))('%s: the count equals its limit (it only goes down)', async (id, rule) => {
    const violations = await rule.check(files);
    const limit = limits[id];
    if (violations.length > limit) {
      const sample = violations.slice(0, 5).map((v) => `${path.relative(ROOT, v.file)}:${v.line} ${v.message}`);
      throw new Error(`${id}: ${violations.length} findings, the limit is ${limit}. New code must follow the rule. First findings:\n${sample.join('\n')}`);
    }
    expect(violations.length, `${id} went down: lower its number in layerFindings.json to ${violations.length}`).toBe(limit);
  });
});
