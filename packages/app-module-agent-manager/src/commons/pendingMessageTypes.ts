/**
 * Type definitions for pending messages.
 * Extracted from dsl-components/detail/pending.ts so forks can use them without circular dependencies.
 */

export interface PendingMessage {
  /** The client message id sent to POST /reply (also the key of the delivery list). */
  messageId: string;
  sessionId: string;
  text: string;
  imageCount: number;
  /** Epoch ms of the click on send. */
  sentAt: number;
  /** 'sending': request in flight; 'delivered': accepted; 'seen': the agent took it (queue dequeue / echo); 'failed': nothing was sent. */
  state: 'sending' | 'delivered' | 'seen' | 'failed';
  /** Message and hint of the failure, when state is 'failed'. */
  error?: string;
  /** 'now' aborts the running tool call: the timeline shows it differently. Absent when unknown. */
  priority?: 'next' | 'now';
}
