import { Text, VerticalStack } from '@wadeck-app/dsl-ui';

/** A tooltip text with one line per call (a group): the card collapses newlines, so each line is a block. */
export function TooltipLines({ text }: { text: string }) {
  return (
    <VerticalStack gap="gap-0">
      {text.split('\n').map((line, index) => (
        <Text key={index} text={line} />
      ))}
    </VerticalStack>
  );
}
