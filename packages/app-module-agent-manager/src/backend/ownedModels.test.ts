import { afterEach, describe, expect, it } from 'vitest';
import { useSandbox } from './apiFixtures.js';
import { createDaemonApi } from './daemon/daemonApi.js';
import { startFakeDaemon } from './daemon/fakeDaemon.js';
import type { FakeDaemon } from './daemon/fakeDaemon.js';
import { makeModule } from './testKit.js';

const box = useSandbox();
let daemon: FakeDaemon | undefined;
afterEach(async () => {
  await daemon?.stop();
  daemon = undefined;
});

const mod = () => makeModule({ dataDir: box.data, options: { daemon: createDaemonApi({ cacheMs: 0, timeoutMs: 3000 }) } });

describe('GET /models', () => {
  it('passes the provider report of the daemon, without a PIN (a read of names, no secret)', async () => {
    daemon = await startFakeDaemon(box.config);
    const report = { provider: { kind: 'bedrock', evidence: ['CLAUDE_CODE_USE_BEDROCK is on in the daemon environment: bedrock'] }, choices: [{ value: 'us.anthropic.claude-haiku-4-5-20251001-v1:0', label: 'Haiku 4.5 (Bedrock id)', hint: 'h' }], note: '' };
    daemon.modelsAnswer = report;
    const answer = await mod().call('GET', '/models');
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ ok: true, ...report });
    expect(daemon.requests.at(-1)).toMatchObject({ method: 'GET', path: '/models' });
  });

  it('a daemon that does not know the route (older) is said with the fix, as data', async () => {
    daemon = await startFakeDaemon(box.config);
    const answer = await mod().call('GET', '/models');
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-too-old' } });
    expect(answer.body.errorText).toContain('agent-manager');
  });

  it('a malformed answer is a bad-answer error, never an empty list', async () => {
    daemon = await startFakeDaemon(box.config);
    daemon.modelsAnswer = { provider: 'bedrock' };
    const answer = await mod().call('GET', '/models');
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-bad-answer' } });
  });

  it('no daemon: the error of the daemon, as data', async () => {
    const answer = await mod().call('GET', '/models');
    expect(answer.body).toMatchObject({ ok: false, error: { code: 'daemon-not-running' } });
  });
});
