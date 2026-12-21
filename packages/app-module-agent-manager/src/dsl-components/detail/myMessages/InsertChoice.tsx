import { ButtonAction, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { oneLine } from '@/dsl-components/logic/myMessages.js';
import type { FieldFill } from './useFieldFill.js';

/** The question under the composer when a past message is offered while the field holds a draft: nothing changes until the user answers. */
export function InsertChoice({ fill }: { fill: FieldFill }) {
  if (fill.pending === undefined) {
    return null;
  }
  return (
    <VerticalStack gap="gap-1" role="group" ariaLabel="Use a previous message" data-my-messages-choice="">
      <Text live size="xs" text={`The field already holds a draft. What do you want to do with "${oneLine(fill.pending, 80)}"?`} />
      <HorizontalStack gap="gap-1" wrap>
        <ButtonAction size="sm" variant="primary" label="Replace the draft" onClick={() => fill.choose('replace')} />
        <ButtonAction size="sm" variant="secondary" label="Add after the draft" onClick={() => fill.choose('append')} />
        <ButtonAction size="sm" variant="ghost" label="Cancel" onClick={fill.cancel} />
      </HorizontalStack>
    </VerticalStack>
  );
}
