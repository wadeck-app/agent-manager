import { Banner, Collapsible, HorizontalStack, ScrollArea, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { Chip } from '../ui/marks/Chip.js';
import { attentionOf } from './remoteModel.js';
import { useNow } from '../ui/hooks.js';
import { RemotePeerBlock } from './RemotePeerBlock.js';
import type { RemotePeersState } from './useRemotePeers.js';

/**
 * "Other machines": the agents of the peers listed in remote-peers.json, shown as `<machine>/<agent>`, each machine with a chip (age, asleep, not allowed, old version, error),
 * its stale rows kept and marked, a text reply for one agent, and the Wake and Ask for access buttons (a click only: nothing here wakes or asks by itself). Phase 1 (AGENT-87, T-37).
 */
/** The panel for a state somebody else polls (the Agents workspace polls once for its lists AND this panel, so the machines are asked once). */
export function RemotePeersView({ state }: { state: RemotePeersState & { refreshNow: () => void } }) {
  const { list, receivedAt, error, loading, refreshNow } = state;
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
  const attention = attentionOf(list.peers);
  // Visible when collapsed: a machine with a problem must not hide behind the closed section. It flows under the title when the column is narrow.
  const header = (
    <HorizontalStack gap="gap-2" align="items-center" wrap>
      <Text text={title} weight="semibold" />
      {attention.count === 0 ? null : (
        <Chip data-remote-attention={String(attention.count)} variant={attention.danger ? 'danger' : 'warning'} icon={attention.danger ? 'circle-alert' : 'triangle-alert'}>
          {attention.text}
        </Chip>
      )}
    </HorizontalStack>
  );
  return (
    <VerticalStack gap="gap-0" data-remote-panel="">
      <Collapsible header={header} wrap defaultOpen={false} padding="sm" look="plain">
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
