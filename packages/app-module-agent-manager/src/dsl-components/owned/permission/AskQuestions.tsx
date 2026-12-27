import { Badge, ButtonAction, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import { PermissionInput } from './PermissionInput.js';
import type { AskQuestion } from './permissionBlocks.js';

/** What this page cannot do for the tool: said in the form, not discovered by clicking. */
export const ASK_LIMIT_TEXT = 'This page cannot send an answer to these questions: it only allows or denies the tool call. Answer in the terminal (Hand over to Terminal), or Deny with a reason that tells the agent what to do instead.';

/** The questions of an AskUserQuestion request as text (header, question, options with their description), the raw input one click away. */
export function AskQuestions({ questions, raw }: { questions: AskQuestion[]; raw: string }) {
  const [showRaw, setShowRaw] = useState(false);
  return (
    <VerticalStack gap="gap-3" data-permission-questions="">
      {questions.map((question, index) => (
        <VerticalStack key={`${index}-${question.question}`} gap="gap-1" data-permission-question={String(index)}>
          <HorizontalStack wrap align="items-center" gapX="gap-2" gapY="gap-0.5">
            {question.header !== '' ? <Badge label={question.header} variant="default" /> : null}
            <Text text={question.question} size="sm" weight="semibold" wrap="anywhere" />
          </HorizontalStack>
          {question.multiSelect ? <Text text="Several answers can be chosen." size="xs" tone="muted" /> : null}
          {question.options.length > 0 ? (
            <VerticalStack as="ul" gap="gap-0.5" paddingX="md" ariaLabel={`Options of: ${question.question}`}>
              {question.options.map((option) => (
                <VerticalStack key={option.label} as="li">
                  <Text text={option.label} size="sm" weight="medium" wrap="anywhere">
                    {option.description !== '' ? <Text text={` - ${option.description}`} size="sm" tone="muted" /> : null}
                  </Text>
                </VerticalStack>
              ))}
            </VerticalStack>
          ) : null}
        </VerticalStack>
      ))}
      <Text text={ASK_LIMIT_TEXT} size="xs" tone="muted" />
      <ButtonAction variant="link" size="xs" ariaExpanded={showRaw} onClick={() => setShowRaw(!showRaw)} icon={showRaw ? 'chevron-up' : 'chevron-down'} label={showRaw ? 'Hide the raw input' : 'Show the raw input'} />
      {showRaw ? <PermissionInput label="Raw input" text={raw} /> : null}
    </VerticalStack>
  );
}
