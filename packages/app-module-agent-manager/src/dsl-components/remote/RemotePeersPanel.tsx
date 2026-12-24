import { Banner, Collapsible, ScrollArea, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useNow } from '../ui/hooks.js';
import { RemotePeerBlock } from './RemotePeerBlock.js';
import { useRemotePeers } from './useRemotePeers.js';

/**
 * "Other machines": the agents of the peers listed in remote-peers.json, shown as `<machine>/<agent>`, each machine with a chip (age, asleep, not allowed, old version, error),
 * its stale rows kept and marked, a text reply for one agent, and the Wake and Ask for the set buttons (a click only: nothing here wakes or asks by itself). Phase 1 (AGENT-87, T-37).
 */
export function RemotePeersPanel() {
  const { list, receivedAt, error, loading, refreshNow } = useRemotePeers();
  const now = useNow(5000);
  if (loading) {
    return null;
  }
  const errorBanner = error === '' ? null : <Banner variant="danger">{`The other machines could not be read. ${error}`}</Banner>;
  if (list === undefined) {
    return <VerticalStack padding="sm" data-remote-panel="error">{errorBanner}</VerticalStack>;
  }
  const agents = list.peers.reduce((sum, peer) => sum + peer.rows.length, 0);
  const title = !list.configured || list.peers.length === 0 ? 'Other machines: none configured' : `Other machines (${list.peers.length}, ${agents} ${agents === 1 ? 'agent' : 'agents'})`;
  return (
    <VerticalStack gap="gap-0" data-remote-panel="">
      <Collapsible title={title} defaultOpen={false} padding="sm" look="plain">
        <ScrollArea maxHeight="lg" ariaLabel="Agents of the other machines">
          <VerticalStack gap="gap-2">
            {errorBanner}
            {list.hint === '' ? null : <Text text={list.hint} tone="muted" size="sm" />}
            {list.peers.map((peer) => (
              <RemotePeerBlock key={peer.peer} peer={peer} ageMs={peer.ageMs === undefined ? undefined : peer.ageMs + Math.max(0, now - receivedAt)} onChanged={refreshNow} />
            ))}
          </VerticalStack>
        </ScrollArea>
      </Collapsible>
    </VerticalStack>
  );
}
