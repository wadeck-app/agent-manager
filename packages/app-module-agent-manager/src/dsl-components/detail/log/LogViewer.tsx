import { LogErrorBoundary } from './LogErrorBoundary.js';
import { LogViewerBody } from './LogViewerBody.js';
export type { LogViewerProps } from './logViewerTypes.js';
import type { LogViewerProps } from './logViewerTypes.js';

/** The log of the selected session, filling its parent. A new session id starts from scratch (state is keyed by it). A failure to draw it is said here, with what to do, and leaves the rest of the page usable. */
export function LogViewer(props: LogViewerProps) {
  return (
    <LogErrorBoundary key={props.session.sessionId}>
      <LogViewerBody key={props.session.sessionId} {...props} />
    </LogErrorBoundary>
  );
}
