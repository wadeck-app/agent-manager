import type { AgentRow } from '../data/types.js';
import type { LogViewerProps } from './log/LogViewer.js';
import { AgentDetailPane } from './AgentDetailPane.js';
import { MyMessagesProvider } from './myMessages/MyMessagesContext.js';

/**
 * What the detail pane shows under the header: the log of the session (scrolls inside, with the sub-agent panel beside it), the permission requests of a Web session
 * launched from agent-manager, and the reply box (fixed at the bottom).
 */
export interface AgentDetailProps {
  session: AgentRow;
  /** A thread was started from a message of the log: the page lists and selects it. */
  onThreadStarted?: LogViewerProps['onThreadStarted'];
  /** The uuid of the message the log must bring into view (the link back from a thread). */
  focusMessageId?: string;
}

export function AgentDetail(props: AgentDetailProps) {
  // The A/B test my-messages (how the person gets back the messages they sent) is declared once for the pane.
  return (
    <MyMessagesProvider>
      <AgentDetailPane {...props} />
    </MyMessagesProvider>
  );
}
