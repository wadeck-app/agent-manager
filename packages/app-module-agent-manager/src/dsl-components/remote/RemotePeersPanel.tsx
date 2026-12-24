import { RemotePeersView } from './RemotePeersView.js';
import { useRemotePeers } from './useRemotePeers.js';

/** "Other machines" for a view that polls by itself (the Agents workspace polls once and renders `RemotePeersView` directly). */
export function RemotePeersPanel() {
  const state = useRemotePeers();
  return <RemotePeersView state={state} />;
}
