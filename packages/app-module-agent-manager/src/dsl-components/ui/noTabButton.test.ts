// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SRC_DIR } from '../build/paths.js';

const SELF = 'noTabButton.test.ts';

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'generated' ? [] : sources(full);
    }
    return /\.tsx?$/.test(entry.name) && entry.name !== SELF ? [full] : [];
  });
}

describe('TabButton leaves dsl-ui', () => {
  it('no source of the module names TabButton (RailTabButton is our own component and does not match the whole word)', () => {
    const files = sources(SRC_DIR);
    expect(files.length).toBeGreaterThan(100);
    const found = files.flatMap((file) => {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      return lines.flatMap((line, index) => (/\bTabButton\b/.test(line) ? [`${path.relative(SRC_DIR, file)}:${index + 1}`] : []));
    });
    expect(found, 'TabButton leaves dsl-ui: use ChipButton (or the dsl-ui SegmentedControl when it exists)').toEqual([]);
  });
});

describe('toggles come from dsl-ui', () => {
  it('no source of the module makes a toggle out of a ChipButton (use ToggleButton, or SegmentedControl for one choice among several)', () => {
    const files = sources(SRC_DIR);
    const found = files.flatMap((file) => {
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      return lines.flatMap((line, index) => (/\bTOGGLE_CHIP\b|\bPRIORITY_CHIP\b|<ChipButton\b[^>]*aria-pressed/.test(line) ? [`${path.relative(SRC_DIR, file)}:${index + 1}`] : []));
    });
    expect(found, 'use the dsl-ui ToggleButton or SegmentedControl').toEqual([]);
  });
});
