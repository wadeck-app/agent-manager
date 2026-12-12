/**
 * @fork
 * @upstream ContextMenuAnchor
 * @lacks a fixed-position anchor (x, y) that the ContextMenu can portal at, with inline style positioning
 * @considered ContextMenu, Popover
 */
import { ContextMenu, type ContextMenuItem } from '@wadeck-app/dsl-ui';

export function RowMenuAnchor({
  anchor,
  displayName,
  onClose,
  items,
}: {
  anchor: { x: number; y: number };
  displayName: string;
  onClose: () => void;
  items: ContextMenuItem[];
}) {
  return (
    <div data-row-menu-anchor="" aria-label={`Actions of ${displayName}`} style={{ position: 'fixed', left: anchor.x, top: anchor.y, width: 0, height: 0 }}>
      <ContextMenu
        open
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        side="bottom"
        align="start"
        items={items}
        trigger={<span aria-hidden="true" />}
      />
    </div>
  );
}
