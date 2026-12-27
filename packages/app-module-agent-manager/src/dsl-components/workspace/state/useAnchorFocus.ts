import { useCallback, useEffect, useState } from 'react';

/**
 * The message a thread links back to: the source session is opened and its log brings that message into view. `from` is the thread the click came from: the focus
 * lives only while the selection is the source or that thread, so it is cleared on EVERY other selection path (list, back, forget, launch, url).
 */
export function useAnchorFocus(selectedId: string | undefined, setSessionParam: (id: string) => void) {
  const [anchorFocus, setAnchorFocus] = useState<{ sessionId: string; messageId: string; from: string | undefined } | undefined>(undefined);
  useEffect(() => {
    if (anchorFocus !== undefined && selectedId !== anchorFocus.sessionId && selectedId !== anchorFocus.from) {
      setAnchorFocus(undefined);
    }
  }, [anchorFocus, selectedId]);
  const locateAnchor = useCallback(
    (sessionId: string, messageId: string) => {
      setAnchorFocus({ sessionId: sessionId.toLowerCase(), messageId, from: selectedId });
      setSessionParam(sessionId.toLowerCase());
    },
    [setSessionParam, selectedId],
  );
  /** The message to bring into view when `sessionId` is the one open (undefined otherwise). */
  const focusMessageFor = (sessionId: string | undefined): string | undefined => (sessionId !== undefined && anchorFocus !== undefined && anchorFocus.sessionId === sessionId.toLowerCase() ? anchorFocus.messageId : undefined);
  return { clearAnchorFocus: () => setAnchorFocus(undefined), locateAnchor, focusMessageFor };
}
