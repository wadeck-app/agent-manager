import { CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';

/** The lines a banner adds under its text (the refused screen of a terminal), in a titled block. Nothing when there are none. */
export function BannerDetails({ lines }: { lines: string[] | undefined }) {
  if (lines === undefined || lines.length === 0) {
    return null;
  }
  return (
    <VerticalStack gap="gap-1" data-banner-details="">
      <Text text="What the terminal shows" size="xs" tone="muted" />
      <CodeBlock text={lines.join('\n')} wrap copyable={false} maxHeight="30vh" />
    </VerticalStack>
  );
}
