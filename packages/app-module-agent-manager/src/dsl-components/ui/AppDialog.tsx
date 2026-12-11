import { Dialog } from '@wadeck-app/dsl-ui';
import type { ReactNode } from 'react';
import { Scope } from './Scope.js';

export interface AppDialogProps {
  title: string;
  /** Escape, the close button and a click on the backdrop call it. A dialog that is busy ignores them through `dismissible`. */
  onClose: () => void;
  /** False while a request runs that must not be abandoned half way: Escape and the backdrop do nothing, the close button is disabled. */
  dismissible?: boolean;
  /** 'wide' for a form, 'narrow' for a confirmation. */
  size?: 'narrow' | 'wide';
  children: ReactNode;
  /** True while the form holds input that closing would lose: Escape, the backdrop and the close button then ask "Discard changes?" first. */
  dirty?: boolean;
  /** The button row: the library renders it as its own footer, outside the scrolling body. A submit button there names its form with `form`. */
  actions?: ReactNode;
}

/**
 * Size of the library Dialog for each of our two sizes. The old modal was max-w-xl (36 rem) narrow and max-w-3xl (48 rem) wide; the library has
 * md 32 rem, lg 42 rem, xl 56 rem: narrow -> lg (6 rem = 96 px wider), wide -> xl (8 rem = 128 px wider), so no form gets narrower than before.
 */
const SIZE = { narrow: 'lg', wide: 'xl' } as const;

/**
 * The library Dialog for a dialog the caller mounts only while it is open (`{open ? <AppDialog .../> : null}`): the library captures the focused opener on that first
 * render, gives it back on close and on unmount, traps Tab, closes on Escape (capture phase) and on a press that started on the backdrop.
 * The library portals the dialog to the body, outside `.agents-scope`, so the children are wrapped in a Scope (our scoped utilities and the density apply).
 * The focus starts on the element marked `data-autofocus`, else on the first field of the body, else on its first control.
 */
export function AppDialog({ title, onClose, dismissible = true, size = 'wide', children, actions, dirty = false }: AppDialogProps) {
  return (
    <Dialog
      title={title}
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      dismissible={dismissible}
      dirty={dirty}
      size={SIZE[size]}
      actions={actions === undefined ? undefined : <Scope>{actions}</Scope>}
    >
      <Scope>{children}</Scope>
    </Dialog>
  );
}
