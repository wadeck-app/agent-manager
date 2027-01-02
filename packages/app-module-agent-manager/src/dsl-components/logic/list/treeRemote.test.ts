import { describe, expect, it } from 'vitest';
import { row } from '#commons/situations/sessions.js';
import { REMOTE_SHOP, remoteList, remotePeer, remoteRow } from '#commons/situations/remote.js';
import { remoteAgentRows } from '#dsl-components/remote/remoteRows.js';
import { buildTree } from './tree.js';

describe('buildTree with agents of other machines', () => {
  it('a folder of another machine is never merged with the folder of the same name here, and names its machine', () => {
    const local = row({ folder: 'shop', cwd: 'shop', displayName: 'local' });
    const remote = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [remoteRow('mac-m2', REMOTE_SHOP, 'shop')])]), 0);
    const nodes = buildTree([local, ...remote]);
    expect(nodes).toHaveLength(2);
    const remoteNode = nodes.find((node) => node.machine === 'mac-m2')!;
    expect(remoteNode.disambiguation).toBe('mac-m2');
    expect(remoteNode.sessions).toHaveLength(1);
    expect(nodes.find((node) => node.machine === undefined)!.sessions).toEqual([local]);
  });

  it('two machines with the same folder are two folders', () => {
    const rows = remoteAgentRows(remoteList([remotePeer('mac-m2', 'ok', [remoteRow('mac-m2', REMOTE_SHOP, 'shop')]), remotePeer('thinkcentre', 'ok', [remoteRow('thinkcentre', REMOTE_SHOP, 'shop')])]), 0);
    expect(buildTree(rows).map((node) => node.disambiguation).sort()).toEqual(['mac-m2', 'thinkcentre']);
  });
});
