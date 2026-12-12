import { ButtonAction, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { previewOf } from '../logic/guardrails.js';
import type { DenialDto } from '../shared.js';

/** The file the tool touched, or the command (when the PIN route gave it, cut with "Show full"), or the reason there is none. */
export function DetailCell({ denial, withCommands, full, onToggle }: { denial: DenialDto; withCommands: boolean; full: boolean; onToggle: () => void }) {
  const detail = denial.command !== undefined ? previewOf(denial.command, full) : undefined;
  if (detail === undefined) {
    if (denial.file !== '') {
      return <Text text={denial.file} mono wrap="anywhere" />;
    }
    return <Text text={denial.hasCommand && !withCommands ? 'Command hidden: turn on Show commands (PIN)' : 'no command'} tone="muted" />;
  }
  return (
    <VerticalStack gap="gap-1" align="items-start">
      {denial.file !== '' ? <Text text={denial.file} mono wrap="anywhere" /> : null}
      <HorizontalStack wrap gap="gap-2" align="items-start">
        <Text text={detail.text} mono wrap="anywhere" />
        {detail.cut || full ? <ButtonAction variant="link" size="xs" onClick={onToggle} label={full ? 'Show less' : 'Show full'} /> : null}
      </HorizontalStack>
    </VerticalStack>
  );
}
