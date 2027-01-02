import { Banner, ButtonAction, Card, Checkbox, CopyButton, FieldTextarea, Icon, Text, Tooltip, VerticalStack, HorizontalStack } from '@wadeck-app/dsl-ui';
import { useMemo, useState } from 'react';
import { runAction } from '#dsl-components/data/http.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { agentId } from '#dsl-components/logic/states.js';
import type { BatchRecipientResult, BatchRecipientState, BatchReplyResponse } from '#dsl-components/shared.js';
import { prose } from '#dsl-components/logic/log/prose.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';
import { MAX_BATCH_RECIPIENTS, previewText, resultsText, retryableIds, sendBlockText, STATE_WORDS, summaryText } from './batchModel.js';
import { useRecipientChecks } from './useRecipientChecks.js';

const STATE_ICON: Record<BatchRecipientState, { name: string; tone: 'success' | 'danger' | 'warning' }> = {
  sent: { name: 'circle-check', tone: 'success' },
  queued: { name: 'circle-dot', tone: 'success' },
  refused: { name: 'circle-x', tone: 'danger' },
  'maybe-sent': { name: 'circle-help', tone: 'warning' },
  failed: { name: 'circle-alert', tone: 'danger' },
};

/** A new id for one send of the batch (a retry of the SAME send reuses it: the server then never messages a recipient twice). */
function newRequestId(): string {
  return `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface BatchSendDialogProps {
  /** The selected sessions, in the order of the list. */
  rows: readonly AgentRow[];
  onClose: () => void;
}

/**
 * Send one message to the selected sessions. Each recipient shows whether its transport can receive it (read from the existing reply status): the ones that
 * cannot are listed unticked with the reason. One PIN prompt covers the whole batch (the route is sensitive). The per-recipient answer replaces the form and
 * stays until the user closes it: sent, refused, maybe sent (never retried by the module) or failed, each with its reason, with a button that copies them.
 */
export function BatchSendDialog({ rows, onClose }: BatchSendDialogProps) {
  const checks = useRecipientChecks(rows);
  const actions = useFeedActions();
  const [text, setText] = useState('');
  // The recipients the user unticked among the ones that can receive it.
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [phase, setPhase] = useState<'compose' | 'sending' | 'done'>('compose');
  const [requestId, setRequestId] = useState(newRequestId);
  const [results, setResults] = useState<BatchRecipientResult[] | undefined>(undefined);
  const [error, setError] = useState('');

  const eligibleOf = (row: AgentRow): 'checking' | 'ok' | 'skipped' => checks.get(agentId(row))?.state ?? 'checking';
  const included = useMemo(() => rows.filter((row) => eligibleOf(row) === 'ok' && !unticked.has(agentId(row))), [rows, checks, unticked]);
  const skipped = rows.filter((row) => eligibleOf(row) === 'skipped').length;
  const checking = rows.some((row) => eligibleOf(row) === 'checking');
  const block = sendBlockText(text, included.length, checking);

  // A new text or a new set of recipients is a new send: a new request id (the same id would make the server answer "already sent" for the old text).
  const changeText = (value: string): void => {
    setText(value);
    setRequestId(newRequestId());
  };
  const toggleTick = (id: string): void => {
    setUnticked((current) => (current.has(id) ? new Set([...current].filter((other) => other !== id)) : new Set([...current, id])));
    setRequestId(newRequestId());
  };

  const send = async (ids: readonly string[], id: string): Promise<void> => {
    setPhase('sending');
    setError('');
    const result = await runAction<BatchReplyResponse>(() => actions.sendBatchReply({ ids: [...ids], text, requestId: id }));
    if (!result.ok) {
      // No answer: the batch may have been sent in part. The same request id makes a second try safe (a recipient that got it is not messaged again).
      setError(`${result.text} Some recipients may already have the message: sending again with the same button is safe, a recipient that got it is not messaged twice.`);
      // With results already on screen (a retry), they stay and the error is written above them.
      setPhase(results === undefined ? 'compose' : 'done');
      return;
    }
    if (!result.value.ok) {
      const { message, hint } = result.value.error;
      setError(`${message.replace(/\.$/, '')}. ${hint}`);
      setPhase(results === undefined ? 'compose' : 'done');
      return;
    }
    setResults(result.value.results);
    setPhase('done');
  };

  const retry = (): void => {
    if (results === undefined) {
      return;
    }
    const ids = retryableIds(results);
    const next = newRequestId();
    setRequestId(next);
    void send(ids, next);
  };

  if (results !== undefined) {
    const retrying = phase === 'sending';
    const retryable = retryableIds(results).length;
    const maybe = results.filter((result) => result.state === 'maybe-sent').length;
    return (
      <AppDialog
        title="Message sent to the selection"
        size="wide"
        onClose={onClose}
        dismissible={!retrying}
        actions={
          <>
            <CopyButton iconOnly text={resultsText(results)} label="Copy the results" />
            {retryable > 0 ? <ButtonAction variant="secondary" loading={retrying} label={`Retry the ${retryable} refused or failed`} onClick={retry} /> : null}
            <ButtonAction variant="primary" label="Close" disabled={retrying} onClick={onClose} />
          </>
        }
      >
        <VerticalStack gap="gap-3" data-batch-results="" role="status">
          <Text data-batch-summary="" text={summaryText(results)} size="sm" weight="medium" />
          {error === '' ? null : <Banner variant="danger">{error}</Banner>}
          {maybe > 0 ? <Banner variant="warning">{maybe === 1 ? '1 recipient may' : `${maybe} recipients may`} have the message: the connection ended before the answer. Open their logs to check before sending it again, the module never retries them by itself.</Banner> : null}
          <Card border padding="none">
            <VerticalStack as="ul" ariaLabel="Results" divided padding="md">
              {results.map((result) => {
                const look = STATE_ICON[result.state];
                return (
                  <VerticalStack key={result.id} as="li" role="listitem" data-result-state={result.state} gap="gap-1">
                    <HorizontalStack gap="gap-2" align="items-start">
                      <Icon aria-hidden="true" name={look.name} tone={look.tone} />
                      <VerticalStack gap="gap-0.5" fill>
                        <Text text={result.name} size="sm" weight="medium" truncate />
                        <Text text={STATE_WORDS[result.state]} size="xs" tone={look.tone} />
                        {result.reason === '' ? null : <Text text={prose(result.reason)} size="xs" tone="muted" wrap="words" />}
                      </VerticalStack>
                    </HorizontalStack>
                  </VerticalStack>
                );
              })}
            </VerticalStack>
          </Card>
          {retrying ? (
            <HorizontalStack gap="gap-2" role="status">
              <Icon name="loader-circle" size="sm" tone="muted" spin />
              <Text text="Sending again to the refused or failed ones..." size="sm" tone="muted" />
            </HorizontalStack>
          ) : null}
        </VerticalStack>
      </AppDialog>
    );
  }

  const sending = phase === 'sending';
  return (
    <AppDialog
      title={`Send a message to ${rows.length} selected`}
      size="wide"
      onClose={onClose}
      dismissible={!sending}
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" disabled={sending} onClick={onClose} />
          <Tooltip content={block === '' ? 'Asks the PIN once for the whole batch' : block}>
            <ButtonAction variant="primary" loading={sending} disabled={block !== ''} icon="send-horizontal" label={included.length > 0 ? `Send to ${included.length}` : 'Send'} onClick={() => void send(included.map((row) => row.sessionId.toLowerCase()), requestId)} />
          </Tooltip>
        </>
      }
    >
      <VerticalStack gap="gap-3">
        <FieldTextarea label="Message" value={text} onChange={changeText} rows={5} placeholder="The same text is sent to every ticked session" disabled={sending} />
        <VerticalStack gap="gap-2">
          <Text text="Recipients" size="sm" weight="medium" block />
          <Card border padding="none">
            <VerticalStack as="ul" role="list" ariaLabel="Recipients" divided padding="md">
              {rows.map((row) => {
                const id = agentId(row);
                const eligibility = checks.get(id) ?? { state: 'checking' as const };
                const ticked = eligibility.state === 'ok' && !unticked.has(id);
                return (
                  <VerticalStack key={id} as="li" role="listitem" data-recipient={id} data-eligibility={eligibility.state} gap="gap-1">
                    <HorizontalStack gap="gap-2" align="items-start">
                      <Checkbox
                        aria-label={`Send to ${row.displayName}`}
                        checked={ticked}
                        disabled={eligibility.state !== 'ok' || sending}
                        onChange={() => toggleTick(id)}
                      />
                      <VerticalStack gap="gap-0.5" fill>
                        <Text text={row.displayName} size="sm" weight="medium" truncate />
                        {eligibility.state === 'checking' ? <Text text="Checking its transport..." size="xs" tone="muted" /> : null}
                        {eligibility.state === 'skipped' ? (
                          <VerticalStack gap="gap-0">
                            <Text text="Skipped." size="xs" weight="medium" tone="warning" />
                            <Text text={prose(eligibility.reason)} size="xs" tone="warning" wrap="words" />
                          </VerticalStack>
                        ) : null}
                      </VerticalStack>
                    </HorizontalStack>
                  </VerticalStack>
                );
              })}
            </VerticalStack>
          </Card>
        </VerticalStack>
        <Text text={previewText(included.length, skipped)} data-batch-preview="" size="sm">
          <Text text={` (at most ${MAX_BATCH_RECIPIENTS} per batch)`} tone="muted" />
        </Text>
        {error === '' ? null : <Banner variant="danger">{error}</Banner>}
        {block === '' || text.trim() === '' ? null : <Text text={block} size="xs" tone="warning" />}
      </VerticalStack>
    </AppDialog>
  );
}
