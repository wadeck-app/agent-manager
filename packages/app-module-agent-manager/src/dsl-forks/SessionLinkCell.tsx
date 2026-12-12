/**
 * @fork
 * @upstream SessionLink
 * @lacks 'a styled link that opens in the same tab with a text-primary color and underline'
 * @considered ListRow
 */

interface SessionLinkCellProps {
  displayName: string;
  sessionId: string;
  pageBase: string;
}

export function SessionLinkCell({ displayName, sessionId, pageBase }: SessionLinkCellProps) {
  return (
    <a href={`${pageBase}/agents?session=${encodeURIComponent(sessionId)}`} className="text-primary underline">
      {displayName}
    </a>
  );
}
