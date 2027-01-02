import { CodeBlock, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { formatBytes } from '../frame/format.js';
import { OUTPUT_CAP_CHARS, OUTPUT_CAP_LINES } from '../body/sizes.js';

/** The output of a tool call: a code block with its copy button, cut to the first lines and characters until "Show more". */
export function ToolOutput({ text, bytes }: { text: string; bytes?: number }) {
  return (
    <VerticalStack gap="gap-1">
      <Text text={`Output${bytes === undefined ? '' : ` (${formatBytes(bytes)})`}`} tone="muted" size="xs" />
      <CodeBlock text={text} wrap maxHeight="24rem" maxChars={OUTPUT_CAP_CHARS} maxLines={OUTPUT_CAP_LINES} copyLabel="Copy output" ariaLabel="Tool output" />
    </VerticalStack>
  );
}
