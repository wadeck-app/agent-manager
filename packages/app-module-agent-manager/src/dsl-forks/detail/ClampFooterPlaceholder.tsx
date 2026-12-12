/**
 * @fork
 * @upstream EmptyHidable
 * @lacks a hidden div that only appears when it has content (empty:hidden)
 * @considered VerticalStack
 */

export function ClampFooterPlaceholder({ setRef }: { setRef: (el: HTMLDivElement | null) => void }) {
  return <div ref={setRef} className="empty:hidden" />;
}
