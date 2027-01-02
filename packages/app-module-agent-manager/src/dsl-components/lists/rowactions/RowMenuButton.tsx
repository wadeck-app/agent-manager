import { Tooltip } from '@wadeck-app/dsl-ui';
import { RowIconButton } from './RowIconButton.js';

/**
 * The always visible, low emphasis "..." button of a row (the shared RowIconButton, no hover reveal: it is there for touch and for discovery). It opens the
 * menu under itself. Not a tab stop, like every row button: the keyboard opens the same menu from the row (context-menu key or Shift+F10).
 * It sits in a fixed 24 px column (the 28 px button overflows it by 2 px on each side, so the name keeps the room): the buttons of all the rows are one vertical axis.
 */
export function RowMenuButton({ name, onMenu, readOnlyReason }: { name: string; onMenu: (anchor: { x: number; y: number }) => void; /** The row cannot be acted on from here (an agent of another machine): the button stays, in its column, grey, and says why. */ readOnlyReason?: string }) {
  return (
    <Tooltip content={readOnlyReason ?? 'Actions: move, flag, pin, mark seen (right-click)'} side="left">
      <RowIconButton
        label={`Actions of ${name}`}
        onClick={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          onMenu({ x: box.left, y: box.bottom + 2 });
        }}
        disabled={readOnlyReason !== undefined}
        icon="ellipsis-vertical"
        aria-haspopup="menu"
        data-row-menu-column=""
      />
    </Tooltip>
  );
}
