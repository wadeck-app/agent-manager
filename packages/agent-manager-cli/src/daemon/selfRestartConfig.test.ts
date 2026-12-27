import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { removeTempDir } from '../testing/testHelpers.js';
import { readDaemonSelfRestart } from './selfRestartConfig.js';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    removeTempDir(root);
  }
});

function configWith(text: string | undefined): string {
  const dir = mkdtempSync(join(tmpdir(), 'agent-manager-selfrestart-cfg-'));
  roots.push(dir);
  const configDir = join(dir, 'config');
  mkdirSync(configDir, { recursive: true });
  if (text !== undefined) {
    writeFileSync(join(configDir, 'config.yml'), text);
  }
  return configDir;
}

describe('daemonSelfRestart in config.yml (D65)', () => {
  it('no file, or no key: on, said as the default', () => {
    expect(readDaemonSelfRestart(configWith(undefined))).toMatchObject({ enabled: true, source: 'default' });
    expect(readDaemonSelfRestart(configWith('autoUpdate: false\n'))).toMatchObject({ enabled: true, source: 'default' });
  });

  it('true and false (comments, quotes, CRLF and a BOM tolerated)', () => {
    expect(readDaemonSelfRestart(configWith('daemonSelfRestart: false\n'))).toMatchObject({ enabled: false, source: 'config.yml' });
    expect(readDaemonSelfRestart(configWith('autoUpdate: false\r\ndaemonSelfRestart: true # on\r\n'))).toMatchObject({ enabled: true, source: 'config.yml' });
    expect(readDaemonSelfRestart(configWith('\uFEFFdaemonSelfRestart: "false"\n'))).toMatchObject({ enabled: false });
  });

  it('an invalid value is an explicit error naming the file, the line and the fix, never a default', () => {
    expect(() => readDaemonSelfRestart(configWith('daemonSelfRestart: yes\n'))).toThrow(/config\.yml line 1.*daemonSelfRestart must be true or false, got "yes".*set daemonSelfRestart: true or false/s);
    expect(() => readDaemonSelfRestart(configWith('daemonSelfRestart:\n'))).toThrow(/must be true or false, got ""/);
  });

  it('a repeated key, an indented key and an unreadable file are errors too', () => {
    expect(() => readDaemonSelfRestart(configWith('daemonSelfRestart: true\ndaemonSelfRestart: false\n'))).toThrow(/set 2 times \(lines 1, 2\)/);
    expect(() => readDaemonSelfRestart(configWith('other:\n  daemonSelfRestart: false\n'))).toThrow(/line 2.*indented/);
    // config.yml is a folder: readFile fails with something other than ENOENT.
    const configDir = configWith(undefined);
    mkdirSync(join(configDir, 'config.yml'));
    expect(() => readDaemonSelfRestart(configDir)).toThrow(/cannot read .*config\.yml/);
  });
});
