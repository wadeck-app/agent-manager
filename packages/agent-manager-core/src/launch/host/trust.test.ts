import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeDir } from '../../testing/testFixtures.js';
import { checkFolderTrust } from './trust.js';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) {
    removeDir(dir);
  }
});

function claudeJson(projects: Record<string, unknown> | string | undefined): string {
  const dir = mkdtempSync(join(tmpdir(), 'agent-manager-trust-'));
  dirs.push(dir);
  const file = join(dir, '.claude.json');
  if (projects !== undefined) {
    writeFileSync(file, typeof projects === 'string' ? projects : JSON.stringify({ projects }));
  }
  return file;
}

describe('checkFolderTrust (the trust dialog of an interactive claude blocks an untrusted folder, measured a9)', () => {
  it('trusted when the folder has hasTrustDialogAccepted (the key uses forward slashes, as Claude Code writes it)', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const file = claudeJson({ 'C:/work/shop': { hasTrustDialogAccepted: true } });
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    expect(await checkFolderTrust('C:\\work\\shop', file)).toEqual({ trusted: true });
  });

  it('a trusted ancestor makes the subfolder trusted and says which one (Claude Code shows no dialog there, measured research/folder-trust.md)', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const file = claudeJson({ 'C:/work': { hasTrustDialogAccepted: true } });
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    expect(await checkFolderTrust('C:\\work\\shop\\api', file)).toEqual({ trusted: true, via: 'C:/work' });
  });

  it('a nearer entry that is false does not hide a trusted ancestor (the measured case: _temp false, its parent true)', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const file = claudeJson({ 'C:/work': { hasTrustDialogAccepted: true }, 'C:/work/_temp': { hasTrustDialogAccepted: false }, 'C:/work/_temp/probe': { hasTrustDialogAccepted: false } });
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    expect(await checkFolderTrust('C:\\work\\_temp', file)).toEqual({ trusted: true, via: 'C:/work' });
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    expect(await checkFolderTrust('c:/WORK/_temp/probe/', file)).toEqual({ trusted: true, via: 'C:/work' });
  });

  it('the NEAREST trusted ancestor is the one named', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const file = claudeJson({ 'C:/work': { hasTrustDialogAccepted: true }, 'C:/work/shop': { hasTrustDialogAccepted: true } });
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    expect(await checkFolderTrust('C:/work/shop/api', file)).toEqual({ trusted: true, via: 'C:/work/shop' });
  });

  it('a sibling or a folder whose name only starts like a trusted one is not covered', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const file = claudeJson({ 'C:/work': { hasTrustDialogAccepted: true } });
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    expect((await checkFolderTrust('C:/work2/shop', file)).trusted).toBe(false);
  });

  it('not trusted: no entry, or an entry that is not accepted, with the one command that fixes it', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    for (const projects of [{}, { 'C:/work/shop': { hasTrustDialogAccepted: false } }, { 'C:/work/shop': {} }]) {
      // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
      const result = await checkFolderTrust('C:\\work\\shop', claudeJson(projects));
      expect(result.trusted).toBe(false);
      expect(!result.trusted && result.reason).toMatch(/not trusted/);
      expect(!result.trusted && result.reason).toMatch(/cd .*shop.*claude|claude.*C:\\work\\shop/s);
    }
  });

  it('a Claude Code config that is missing or unreadable is a refusal that names the file, never a silent yes', async () => {
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const missing = await checkFolderTrust('C:\\work\\shop', claudeJson(undefined));
    expect(missing.trusted).toBe(false);
    expect(!missing.trusted && missing.reason).toContain('.claude.json');
    // violations-suppress: shared/no-out-of-repo-path a path as a plain test input (a claude.json is written in a temp folder), never read from disk
    const broken = await checkFolderTrust('C:\\work\\shop', claudeJson('{not json'));
    expect(broken.trusted).toBe(false);
    expect(!broken.trusted && broken.reason).toMatch(/not valid JSON|cannot be read/);
  });

  it('works for a POSIX path too', async () => {
    const file = claudeJson({ '/home/me/shop': { hasTrustDialogAccepted: true } });
    expect(await checkFolderTrust('/home/me/shop', file)).toEqual({ trusted: true });
    expect(await checkFolderTrust('/home/me/shop/api', file)).toEqual({ trusted: true, via: '/home/me/shop' });
  });
});
