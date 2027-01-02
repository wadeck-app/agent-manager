import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// One icon per concept (user, 2026-12-11): a bypass is a shield with a check, adding one a shield with a plus, removing one a shield with a minus, a blocked
// category a shield with an alert (a component or, since the icon names of dsl-ui 512, the name `shield-plus` / `shield-minus`), the Guardrails page a plain shield. The crossed shield (ShieldOff) and a bare Plus on Add bypass drew the same ideas differently.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      return sources(path);
    }
    return /\.tsx$/.test(entry) && !/\.test\.tsx$/.test(entry) ? [path] : [];
  });
}

const files = sources(ROOT).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
// A lucide element (`<ShieldCheck`) or the same icon by its dsl-ui name (`name="shield-check"`).
const iconName = (icon: string): string => icon.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
const usesOf = (icon: string): string[] => files.filter((file) => new RegExp(`<${icon}\\b|(?:name|icon)="${iconName(icon)}"`).test(file.text)).map((file) => file.path.slice(ROOT.length + 1).replaceAll('\\', '/'));

describe('one icon per concept', () => {
  it('the crossed shield is not used: a bypass is a ShieldCheck, removing one a ShieldMinus', () => {
    expect(usesOf('ShieldOff')).toEqual([]);
  });

  it('every button that adds a bypass has the ShieldPlus', () => {
    const adders = files.filter((file) => /label="Add bypass"|label=\{?`?Add bypass|label="Add bypass to/.test(file.text) || /<BatchAct label="Add bypass"/.test(file.text));
    expect(adders.length).toBeGreaterThanOrEqual(3);
    for (const file of adders) {
      expect(file.text, file.path).toMatch(/<ShieldPlus\b|icon="shield-plus"/);
    }
  });

  it('every button that removes bypasses has the ShieldMinus', () => {
    const removers = files.filter((file) => /<BatchAct label="Remove bypass"/.test(file.text) || /ButtonAction[^\n]*label=\{[^}]*[Rr]emove/.test(file.text));
    expect(removers.length).toBeGreaterThanOrEqual(2);
    for (const file of removers) {
      expect(file.text, file.path).toMatch(/<ShieldMinus\b|icon="shield-minus"/);
    }
  });

  it('the active bypass chip draws the same ShieldCheck as the rail', () => {
    expect(usesOf('ShieldCheck')).toEqual(expect.arrayContaining(['detail/status/chips/BypassChips.tsx', 'detail/log/subagents/SubagentAside.tsx']));
  });
});
