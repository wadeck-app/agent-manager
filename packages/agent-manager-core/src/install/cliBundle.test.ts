import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getErrorMessage } from '../util/errors.js';
import { CliBundleError, cliBundlePath, readCliBundle, writeCliBundle } from './cliBundle.js';

let dir: string;
let bundle: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cli-bundle-'));
  mkdirSync(join(dir, 'npm'));
  bundle = join(dir, 'npm', 'agent-manager.cjs');
  writeFileSync(bundle, '');
});

const record = (over: Record<string, unknown> = {}): string => JSON.stringify({ node: process.execPath, bundle, version: '1.0.0', ...over });

async function failureOf(): Promise<CliBundleError> {
  try {
    await readCliBundle(dir);
  } catch (error) {
    return error as CliBundleError;
  }
  throw new Error('readCliBundle did not throw');
}

describe('cli-bundle.json', () => {
  it('round-trips what writeCliBundle wrote', async () => {
    await writeCliBundle(dir, { node: process.execPath, bundle, version: '1.0.0' });
    expect(await readCliBundle(dir)).toEqual({ node: process.execPath, bundle, version: '1.0.0' });
  });

  it('a missing file is cli-bundle-unknown with the register fix', async () => {
    const error = await failureOf();
    expect(error.code).toBe('cli-bundle-unknown');
    expect(error.fix).toBe('run: agent-manager cli register, then try again');
    expect(getErrorMessage(error)).toContain(cliBundlePath(dir));
  });

  it.each([
    ['not JSON', () => 'nope'],
    ['no bundle', () => JSON.stringify({ node: process.execPath, version: '1' })],
    ['a bundle not named agent-manager.cjs', () => record({ bundle: process.execPath })],
    ['a relative bundle', () => record({ bundle: 'agent-manager.cjs' })],
    ['a bundle that does not exist', () => record({ bundle: join(dir, 'gone', 'agent-manager.cjs') })],
    ['a node that does not exist', () => record({ node: join(dir, 'no-node.exe') })],
  ])('refuses %s', async (_label, text) => {
    writeFileSync(cliBundlePath(dir), text());
    const error = await failureOf();
    expect(error.code).toBe('cli-bundle-invalid');
    expect(error.fix).toContain('agent-manager cli register');
  });
});
