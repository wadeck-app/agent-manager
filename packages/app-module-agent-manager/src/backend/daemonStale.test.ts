import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { useSandbox } from './apiFixtures.js';
import { createDaemonApi } from './daemon/daemonApi.js';
import { startFakeDaemon } from './daemon/fakeDaemon.js';
import type { FakeDaemon } from './daemon/fakeDaemon.js';
import { readInstalledVersion } from './installedVersion.js';
import { makeModule } from './testKit.js';

const box = useSandbox();
const SENTENCE = 'daemon runs 2026.12.6-129, installed 2026.12.6-141: restart it to load the new version: agent-manager stop, then agent-manager start --detach (live Web sessions are closed by stop and can be resumed)';

let daemon: FakeDaemon | undefined;
afterEach(async () => {
  await daemon?.stop();
  daemon = undefined;
});

const mod = (installedVersion: () => string) => makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }), installedVersion } });

describe('DaemonApi.version', () => {
  it('is the version the daemon publishes in GET /version', async () => {
    daemon = await startFakeDaemon(box.config, { version: '2026.12.6-129' });
    expect(await createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }).version()).toBe('2026.12.6-129');
  });
});

describe('GET /sessions: a daemon older than the installed build (D62)', () => {
  it('different versions: daemonStaleText is the sentence with both versions and the restart commands', async () => {
    daemon = await startFakeDaemon(box.config, { version: '2026.12.6-129' });
    const { body } = await mod(() => '2026.12.6-141').call('GET', '/sessions');
    expect(body.ownedError).toBeNull();
    expect(body.daemonStaleText).toBe(SENTENCE);
  });

  it('same version: empty', async () => {
    daemon = await startFakeDaemon(box.config, { version: '2026.12.6-141' });
    const { body } = await mod(() => '2026.12.6-141').call('GET', '/sessions');
    expect(body.daemonStaleText).toBe('');
  });

  it('a dev build on either side: empty (the installed version is not even read)', async () => {
    daemon = await startFakeDaemon(box.config, { version: '2026.12.6-129' });
    expect((await mod(() => '0.0.0-dev').call('GET', '/sessions')).body.daemonStaleText).toBe('');
    await daemon.stop();
    daemon = await startFakeDaemon(box.config, { version: '0.0.0-local' });
    expect((await mod(() => { throw new Error('must not be read'); }).call('GET', '/sessions')).body.daemonStaleText).toBe('');
  });

  it('daemon not running: empty (ownedError says it)', async () => {
    const { body } = await mod(() => '2026.12.6-141').call('GET', '/sessions');
    expect(body.ownedError).toMatchObject({ code: 'daemon-not-running' });
    expect(body.daemonStaleText).toBe('');
  });

  it('the installed version cannot be read while the daemon is a release: a visible sentence with the reason, never silence', async () => {
    daemon = await startFakeDaemon(box.config, { version: '2026.12.6-129' });
    const { body } = await mod(() => { throw new Error('no manifest here'); }).call('GET', '/sessions');
    expect(body.daemonStaleText).toContain('2026.12.6-129');
    expect(body.daemonStaleText).toContain('no manifest here');
    expect(body.daemonStaleText).toContain('agent-manager stop');
  });
});

describe('readInstalledVersion', () => {
  it('reads the version stamped in the manifest.json next to api-backend/', () => {
    const dir = join(box.data, 'module');
    mkdirSync(join(dir, 'api-backend'), { recursive: true });
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ id: 'agent-manager', version: '2026.12.6-141' }));
    expect(readInstalledVersion(join(dir, 'api-backend'))).toBe('2026.12.6-141');
  });

  it('fails loudly: no directory, no manifest, no version', () => {
    expect(() => readInstalledVersion(undefined)).toThrow(/cannot locate/);
    expect(() => readInstalledVersion(join(box.data, 'missing', 'api-backend'))).toThrow(/manifest\.json/);
    const dir = join(box.data, 'bad');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'manifest.json'), '{}');
    expect(() => readInstalledVersion(join(dir, 'api-backend'))).toThrow(/no "version"/);
  });
});
