import { afterEach, describe, expect, it } from 'vitest';
import { cleanupDaemons, startTestDaemon } from '../daemonTestKit.js';
import { cachedReport } from './apiServer.js';

afterEach(cleanupDaemons);

const REPORT = { provider: { kind: 'bedrock' as const, evidence: ['CLAUDE_CODE_USE_BEDROCK is on in the daemon environment: bedrock'] }, choices: [{ value: 'us.anthropic.claude-haiku-4-5-20251001-v1:0', label: 'Haiku 4.5 (Bedrock id)', hint: 'h' }], note: '' };

describe('GET /models', () => {
  it('answers the provider report of the daemon, behind the token', async () => {
    const daemon = await startTestDaemon({ modelProvider: () => Promise.resolve(REPORT) });
    const answer = await daemon.call('GET', '/models');
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual(REPORT);
    expect((await daemon.call('POST', '/models', {})).status).toBe(405);
    const refused = await daemon.call('GET', '/models', undefined, { authorization: 'Bearer wrong' });
    expect(refused.status).toBe(401);
  });

  it('a report that fails is a visible 500 with a fix, not an empty list', async () => {
    const daemon = await startTestDaemon({ modelProvider: () => Promise.reject(new Error('boom')) });
    const answer = await daemon.call('GET', '/models');
    expect(answer.status).toBe(500);
    expect(JSON.stringify(answer.body)).toContain('boom');
  });
});

describe('cachedReport', () => {
  it('reads once per window and again after it', async () => {
    let now = 0;
    let reads = 0;
    const cached = cachedReport(() => Promise.resolve({ ...REPORT, note: String(++reads) }), 1000, () => now);
    expect((await cached()).note).toBe('1');
    now = 999;
    expect((await cached()).note).toBe('1');
    now = 1000;
    expect((await cached()).note).toBe('2');
  });
});
