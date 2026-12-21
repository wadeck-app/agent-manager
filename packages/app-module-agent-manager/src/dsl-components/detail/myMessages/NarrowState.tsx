import { ButtonAction, Spinner, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import type { MyMessagesView } from './myMessagesStore.js';

/**
 * What a narrow column (the gutter, the stripe) says while it has no marks to draw: the log is loading, it failed, or there is no message of yours.
 * Undefined when the list is ready and not empty (the caller draws its marks). Said in a tooltip and a status line: the column is too thin for a sentence.
 */
export function narrowStateOf(view: MyMessagesView): { icon: 'loading' | 'error' | 'empty'; sentence: string } | undefined {
  if (view.phase === 'loading') {
    return { icon: 'loading', sentence: 'Loading your messages' };
  }
  if (view.phase === 'error') {
    return { icon: 'error', sentence: `Your messages could not be read: ${view.message} ${view.hint}` };
  }
  return view.messages.items.length === 0 ? { icon: 'empty', sentence: 'You have not sent a message in the loaded part of this log.' } : undefined;
}

/** The column of a narrow variant when `narrowStateOf` has something to say. */
export function NarrowState({ state, label }: { state: NonNullable<ReturnType<typeof narrowStateOf>>; label: string }) {
  return (
    <VerticalStack gap="gap-1" align="items-center" padding="sm" role="group" ariaLabel={label}>
      {state.icon === 'loading' ? <Spinner size="sm" label={state.sentence} /> : null}
      {state.icon === 'error' ? (
        <Tooltip content={state.sentence} side="right">
          <ButtonAction size="xs" variant="ghost" iconOnly icon="triangle-alert" label="Your messages could not be read" />
        </Tooltip>
      ) : null}
      {state.icon === 'empty' ? (
        <Tooltip content={state.sentence} side="right">
          <Text size="xs" tone="muted" text="0" />
        </Tooltip>
      ) : null}
      <Text text={state.sentence} live visuallyHidden />
    </VerticalStack>
  );
}
