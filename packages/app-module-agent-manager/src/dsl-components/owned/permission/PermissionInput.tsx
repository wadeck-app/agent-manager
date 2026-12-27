import { ButtonAction, CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { FOLD_CHARS, FOLD_LINES, isLarge } from './permissionBlocks.js';

/** The first lines of a large text, at most FOLD_CHARS characters, ending with an ellipsis mark so the cut is visible. */
function preview(text: string): string {
  const head = text.split('\n').slice(0, FOLD_LINES).join('\n');
  return head.length > FOLD_CHARS ? `${head.slice(0, FOLD_CHARS)}...` : `${head}\n...`;
}

/**
 * One block of the tool input, as text. A block of more than 3 lines (or one very long line) shows its first 3 lines, with ONE visible button that says how much is hidden
 * (the fold is ours: the block has no control of its own, so there is a single "Show all"). Open, the whole text scrolls inside a box of at most 40% of the screen height.
 */
export function PermissionInput({ label, text }: { label: string; text: string }) {
  const large = isLarge(text);
  const [open, setOpen] = useState(!large);
  const lines = text.split('\n').length;
  return (
    <VerticalStack gap="gap-1" data-permission-input="">
      <Text text={label} size="xs" tone="muted" />
      <CodeBlock
        text={open ? text : preview(text)}
        wrap
        copyable={false}
        maxHeight={open ? '40vh' : undefined}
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
