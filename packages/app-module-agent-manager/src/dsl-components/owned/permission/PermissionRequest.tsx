import { Badge, ButtonAction, FieldText, HorizontalStack, Icon, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { useState } from 'react';
import type { OwnedPermissionDto } from '#dsl-components/shared.js';
import { AskQuestions } from './AskQuestions.js';
import { PermissionInput } from './PermissionInput.js';
import { askQuestions, inputBlocks } from './permissionBlocks.js';

/** The tool with which the agent asks the user questions. */
export const ASK_TOOL = 'AskUserQuestion';

// Shorter than the label: the full sentence is wider than the field on a phone (about 288 px) and was cut. The label keeps the whole sentence for screen readers.
export const REASON_PLACEHOLDER = 'Reason if you deny (optional)';

export interface PermissionRequestProps {
  request: OwnedPermissionDto;
  total: number;
  /** The decision being sent: its button is busy, the other one is off. */
  inFlight: 'allow' | 'deny' | undefined;
  onDecide: (request: OwnedPermissionDto, decision: 'allow' | 'deny', message: string) => void;
}

/** The request the user answers now: what the tool is, what it will do, and two buttons. The deny reason is optional and read by the agent. */
export function PermissionRequest({ request, total, inFlight, onDecide }: PermissionRequestProps) {
  const [reason, setReason] = useState('');
  const title = request.displayName ?? request.toolName;
  const questions = request.toolName === ASK_TOOL ? askQuestions(request.input) : undefined;
  const blocks = inputBlocks(request.input);
  const heading = questions === undefined ? `Permission request: ${title}` : 'The agent asks you a question';
  return (
    <VerticalStack data-permission-request={request.requestId} gap="gap-1.5">
      <HorizontalStack wrap align="items-center" gapX="gap-2" gapY="gap-0.5">
        <Icon name="shield-alert" aria-hidden="true" tone="danger" />
        <Text text={heading} size="sm" weight="semibold" heading={3} />
        {questions !== undefined || title !== request.toolName ? <Text text={request.toolName} size="xs" tone="muted" /> : null}
        {total > 1 ? <Badge label={`1 of ${total}`} variant="danger" /> : null}
      </HorizontalStack>
      {request.description !== undefined && request.description !== '' ? <Tooltip content={request.description} describe={false} maxWidth="xs">
          <Text text={request.description} size="sm" truncate maxWidth="xs" />
        </Tooltip> : null}
      {request.blockedPath !== undefined && request.blockedPath !== '' ? (
        <Text text={`Path outside the allowed folders: `}>
          <Text text={request.blockedPath} mono wrap="anywhere" />
        </Text>
      ) : null}
      {questions !== undefined ? (
        <AskQuestions questions={questions} raw={blocks[0]?.text ?? ''} />
      ) : (
        blocks.map((block) => <PermissionInput key={block.label} label={block.label} text={block.text} />)
      )}
      {/* Narrow: the buttons on one row, the reason full width under them. */}
      <VerticalStack data-permission-actions>
        <FieldText label="Reason for the agent if you deny (optional)" hideLabel placeholder={REASON_PLACEHOLDER} value={reason} onChange={setReason} disabled={inFlight !== undefined} autoComplete="off" />
        <HorizontalStack justify="justify-end" align="items-center" gap="gap-2" data-permission-buttons>
          <ButtonAction variant="danger-outline" loading={inFlight === 'deny'} disabled={inFlight !== undefined} onClick={() => onDecide(request, 'deny', reason)} icon="x" label="Deny" />
          <ButtonAction variant="primary" loading={inFlight === 'allow'} disabled={inFlight !== undefined} onClick={() => onDecide(request, 'allow', '')} icon="check" label="Allow once" />
        </HorizontalStack>
      </VerticalStack>
    </VerticalStack>
  );
}
