// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import postcss, { type AtRule, type Container, type Rule } from 'postcss';
import { afterAll, describe, expect, it } from 'vitest';
import { buildCss } from './build-css.js';
import { staticVariables } from '@/commons/amVars.js';

/**
 * The module has no CSS scope: the shell layers the sheet of every module, so the stylesheet holds plain utilities. What the old wrapper carried (the density scale, the row tints,
 * the muted tints, the log family) lives at `:root` (generated in front of styles/agents.css by build-css.ts); the chosen density is set on the document element by ui/useDensityVars.ts.
 */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-css-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

/** Every style rule of the sheet with its at-rule ancestry, keyframe steps excluded (their selectors are `from`, `50%`). */
function rules(root: Container): { rule: Rule; at: string[] }[] {
  const found: { rule: Rule; at: string[] }[] = [];
  const walk = (node: Container, at: string[]): void => {
    node.each((child) => {
      if (child.type === 'rule') {
        found.push({ rule: child, at });
      } else if (child.type === 'atrule') {
        const atRule = child as AtRule;
        if (!/keyframes$/i.test(atRule.name)) {
          walk(atRule, [...at, `@${atRule.name} ${atRule.params}`]);
        }
      }
    });
  };
  walk(root, []);
  return found;
}

describe('the module stylesheet', () => {
  const outfile = path.join(tmp, 'style.css');
  const parsed = (async () => {
    await buildCss(outfile);
    return postcss.parse(fs.readFileSync(outfile, 'utf8'));
  })();

  it('has no scope: no `.agents-scope` and no important utility', async () => {
    const root = await parsed;
    const all = rules(root);
    expect(all.length).toBeGreaterThan(100);
    expect(root.toString()).not.toContain('agents-scope');
    expect(all.filter(({ rule }) => rule.selector.startsWith('.hidden')).length).toBeGreaterThan(0);
    const important: string[] = [];
    root.walkDecls((decl) => {
      if (decl.important) {
        important.push(`${(decl.parent as Rule).selector} { ${decl.prop} }`);
      }
    });
    // Only a utility a source asks for with a `!` (dsl-ui's SegmentedControl uses `first:!rounded-l`) may be important: a rule of the sheet that is, without a `!` in its class, would be a forced one (Tailwind `important`).
    expect(important.filter((found) => !found.includes('\\!'))).toEqual([]);
  });

  it('sets only `--am-` custom properties on `:root` (the one global rule of the sheet), the static ones', async () => {
    const root = await parsed;
    const rootRules = rules(root).filter(({ rule }) => rule.selector === ':root');
    expect(rootRules).toHaveLength(1);
    const declared: Record<string, string> = {};
    (rootRules[0] as { rule: Rule }).rule.each((node) => {
      if (node.type === 'decl') {
        declared[node.prop] = node.value;
      }
    });
    expect(Object.keys(declared).every((name) => name.startsWith('--am-'))).toBe(true);
    expect(declared).toEqual(staticVariables());
  });

  it('the standard type steps read the shell tokens (not a fixed size, not a module variable)', async () => {
    const css = (await parsed).toString();
    expect(css).toMatch(/\.text-sm\s*\{\s*font-size: var\(--text-sm, /);
  });

  it('keeps the responsive variants and the dark variant as plain utilities', async () => {
    const all = rules(await parsed);
    expect(all.find(({ rule, at }) => at.length === 0 && rule.selector === '.hidden'), 'the .hidden rule is missing').toBeDefined();
    // A responsive class of the module's own sources (ListLayoutPanelFork); dsl-ui is not scanned.
    expect(all.find(({ rule, at }) => rule.selector === '.sm\\:w-80' && at.some((a) => a.includes('min-width: 640px'))), 'the sm:w-80 rule is missing').toBeDefined();
    const dark = all.filter(({ rule }) => rule.selector.includes('.dark *'));
    expect(dark.length).toBeGreaterThan(0);
    expect(dark.every(({ rule }) => /^\.[^ ]+:is\(\.dark \*\)$/.test(rule.selector))).toBe(true);
  });

  it('declares the Geist @font-face and the font-am utility, and overrides no standard font utility', async () => {
    const root = await parsed;
    const faces: string[] = [];
    root.walkAtRules('font-face', (face) => {
      face.walkDecls('font-family', (decl) => {
        faces.push(decl.value);
      });
    });
    expect(faces).toContain("'AM Geist'");
    const family = rules(root).find(({ rule }) => rule.selector === '.font-am');
    expect(family, 'the .font-am rule is missing').toBeDefined();
    const declared = (family as { rule: Rule }).rule.nodes.filter((node) => node.type === 'decl') as unknown as { prop: string; value: string }[];
    expect(declared).toEqual([expect.objectContaining({ prop: 'font-family', value: expect.stringMatching(/^'AM Geist', ui-sans-serif/) })]);
    // Tailwind's own families stay the dsl-ui ones (the module sheet is global): font-sans is not emitted, font-mono keeps the Tailwind stack.
    expect(rules(root).filter(({ rule }) => /^\.font-(sans|serif)$/.test(rule.selector))).toEqual([]);
    const mono = rules(root).find(({ rule }) => rule.selector === '.font-mono');
    expect((mono as { rule: Rule }).rule.toString()).toContain('ui-monospace, SFMono-Regular');
  });

  it('emits no .container component', async () => {
    expect(rules(await parsed).some(({ rule }) => rule.selector.includes('container'))).toBe(false);
  });

  it('the hand-written stylesheet holds no variable of the scale: they come from commons/amVars.ts', () => {
    const source = fs.readFileSync(path.join(import.meta.dirname, '..', 'styles', 'agents.css'), 'utf8');
    expect(source).not.toMatch(/--am-(fs|lh|icon|dot|hit|row|aside|log-max|herdr|muted-tint)/);
    expect(source).not.toContain('data-density');
  });
});

describe('the sizes of the page', () => {
  it('rows, icons, dots, hit targets and the aside are constants: the sheet reads no density variable', async () => {
    const outfile = path.join(tmp, 'sizes.css');
    await buildCss(outfile);
    const css = fs.readFileSync(outfile, 'utf8');
    expect(css).not.toMatch(/--am-(fs|lh|icon|dot|hit|row|aside)/);
    expect(css).toMatch(/\.h-am-icon-sm\s*\{\s*height: 16px/);
  });

  it('keeps the row tints and the muted tints out of `:root`', () => {
    // The tints and muted mixes reference theme tokens: a var() in a custom property resolves where it is declared, so none may sit at `:root`.
    expect(Object.keys(staticVariables()).some((name) => /herdr|muted/.test(name))).toBe(false);
  });
});
