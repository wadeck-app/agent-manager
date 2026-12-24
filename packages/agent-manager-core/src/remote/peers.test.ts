import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REMOTE_PEERS_FILE, readRemotePeers } from './peers.js';

describe('readRemotePeers', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'am-peers-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  const write = (text: string): void => writeFileSync(join(dir, REMOTE_PEERS_FILE), text);

  it('a missing file says so (exists false), it is not an empty list', async () => {
    expect(await readRemotePeers(dir)).toMatchObject({ exists: false, peers: [] });
  });

  it('reads the names', async () => {
    write('{ "peers": ["mac-m2", "thinkcentre"] }');
    expect(await readRemotePeers(dir)).toMatchObject({ exists: true, peers: ['mac-m2', 'thinkcentre'] });
  });

  it.each([['not json'], ['[]'], ['{ "peers": "mac" }'], ['{ "peers": ["a b"] }'], ['{ "peers": ["--x"] }'], ['{ "peers": ["a", "a"] }'], ['{ "peers": [1] }']])('%s is refused with the expected shape', async (text) => {
    write(text);
    await expect(readRemotePeers(dir)).rejects.toMatchObject({ code: 'invalid-request', fix: expect.stringContaining('"peers"') });
  });
});
