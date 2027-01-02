import { useEffect, useId, useRef } from 'react';
import { SHORTCUTS } from '#dsl-components/logic/shortcuts.js';
import { Card, IconButton, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { KeyboardShortcutsPanel, KeyboardKey } from '#dsl-forks/KeyboardShortcutsPanel.js';
import { KeyboardShortcutList } from '#dsl-forks/KeyboardShortcutGrid.js';
import { KeyboardShortcutRow } from '#dsl-forks/KeyboardShortcutRow.js';

export interface ShortcutsHelpProps {
  /** Controlled by the page: the `?` key opens it. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Narrow screen: the button lives in the overflow menu (MoreMenu), only the panel stays here, hanging from the right edge of this spot. */
  hideButton?: boolean;
}

/** The icon button and the small panel that lists the keyboard shortcuts. Escape or a click outside closes it; focus returns to the button. */
export function ShortcutsHelp({ open, onOpenChange, hideButton = false }: ShortcutsHelpProps) {
  const panelId = useId();
  const box = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) {
        // Without its own button the focus goes back to the button of the wrapper around (the overflow menu).
        (box.current?.querySelector<HTMLElement>('button') ?? box.current?.parentElement?.querySelector<HTMLElement>('button[aria-expanded]'))?.focus();
      }
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onOpenChange(false);
      }
    };
    const onPointer = (event: PointerEvent): void => {
      if (box.current !== null && event.target instanceof Node && !box.current.contains(event.target)) {
        onOpenChange(false);
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, onOpenChange]);

  return (
    <>
      {hideButton ? null : <IconButton size="icon-xs" variant={open ? 'neutral' : 'ghost'} aria-label="Keyboard shortcuts" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => onOpenChange(!open)} icon="keyboard" />}
      <KeyboardShortcutsPanel ref={box} open={open} onOpenChange={onOpenChange} hideButton={hideButton} panelId={panelId}>
        <Card header={<Text text="Keyboard shortcuts" weight="medium" />} padding="sm">
          <VerticalStack gap="gap-2">
            <KeyboardShortcutList>
              {SHORTCUTS.map((shortcut) => (
                <KeyboardShortcutRow
                  key={shortcut.keys.join('+')}
                  keys={shortcut.keys.map((key) => (
                    <KeyboardKey key={key}>{key}</KeyboardKey>
                  ))}
                >
                  <Text text={shortcut.text} tone="muted" size="sm" />
                </KeyboardShortcutRow>
              ))}
            </KeyboardShortcutList>
          </VerticalStack>
          <Text text="Shortcuts are off while a text field has the focus. In the reply box: Enter sends, Shift+Enter adds a line." size="xs" tone="muted" />
        </Card>
      </KeyboardShortcutsPanel>
    </>
  );
}
