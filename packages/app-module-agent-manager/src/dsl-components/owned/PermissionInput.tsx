import { ButtonAction, CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { isLarge } from './permissionBlocks.js';

/**
 * One block of the tool input, as text. A block of more than 3 lines (or one very long line) shows 3 lines, with a visible button that says how much is hidden
 * (the whole text stays in the page; open, it scrolls inside a box of at most 40% of the screen height).
 */
export function PermissionInput({ label, text }: { label: string; text: string }) {
  const large = isLarge(text);
  const [open, setOpen] = useState(!large);
  const lines = text.split('\n').length;
  return (
    <VerticalStack gap="gap-1" data-permission-input="">
      <Text text={label} size="xs" tone="muted" />
      <CodeBlock
        text={text}
        wrap
        copyable={false}
        maxHeight={open ? '40vh' : undefined}
        maxLines={open ? undefined : 3}
      />
      {large ? (
        <ButtonAction
          variant="link"
          size="xs"
          ariaExpanded={open}
          onClick={() => setOpen(!open)}
          icon={open ? 'chevron-up' : 'chevron-down'}
          label={open ? 'Fold it' : `Show all (${lines} lines, ${text.length} characters)`}
        />
      ) : null}
    </VerticalStack>
  );
}
