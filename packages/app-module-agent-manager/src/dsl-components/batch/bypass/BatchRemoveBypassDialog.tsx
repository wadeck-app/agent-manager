import { Banner, ButtonAction, Checkbox, CopyButton, FormScope, HorizontalStack, Icon, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useMemo, useState } from 'react';
import { runAction } from '#dsl-components/data/http.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { BatchRevokeOk, BatchRevokeResult, BatchRevokeStatus, CliGrantDto } from '#dsl-components/shared.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';
import { bypassesOf, groupGrants, MAX_BATCH_GRANT_SESSIONS, MAX_BATCH_REVOKE_ITEMS, revokeConfirmLine, revokeResultsText, revokeSummaryText, sessionsOf, type GrantEntry } from './batchBypass.js';
import { ReadProblems } from './ReadProblems.js';
import { useBatchGrants } from './useBatchReads.js';

const STATUS_LOOK: Record<BatchRevokeStatus, { icon: string; tone: 'success' | 'danger'; words: string }> = {
  revoked: { icon: 'circle-check', tone: 'success', words: 'Revoked' },
  refused: { icon: 'circle-x', tone: 'danger', words: 'Refused, nothing revoked' },
  failed: { icon: 'circle-alert', tone: 'danger', words: 'Failed' },
};

function newRequestId(): string {
  return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

const keyOf = (entry: GrantEntry): string => `${entry.sessionId}|${entry.grant.id}`;

/** "once, 1 use left" or "30 min mode, 12 min left" in few words: what tells two bypasses of one category apart. */
function grantWords(grant: CliGrantDto): string {
  const uses = grant.usesLeft === null ? '' : `, ${grant.usesLeft} use${grant.usesLeft === 1 ? '' : 's'} left`;
  return `${grant.mode === 'once' ? 'once' : 'time-boxed'}, ${grant.remainingText} left${uses}`;
}

export interface BatchRemoveBypassDialogProps {
  /** The selected sessions, in the order of the list. */
  rows: readonly AgentRow[];
  onClose: () => void;
}

/**
 * Remove bypasses of the selected sessions (threat-model T-24). It reads the active bypasses of every selected session (one read each, with progress), groups them
 * by category, and revokes the ones the user ticks, nothing ticked at first. The route is PIN-gated; each bypass is proven to be its session's by the plugin's list.
 */
export function BatchRemoveBypassDialog({ rows, onClose }: BatchRemoveBypassDialogProps) {
  const formId = useId();
  const grants = useBatchGrants(rows);
  const actions = useFeedActions();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [requestId, setRequestId] = useState(newRequestId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<BatchRevokeResult[] | undefined>(undefined);

  const groups = useMemo(() => groupGrants(grants.entries), [grants.entries]);
  const chosen = grants.entries.filter((entry) => ticked.has(keyOf(entry)));
  const tooMany = rows.length > MAX_BATCH_GRANT_SESSIONS;
  const block = tooMany
    ? `A batch has at most ${MAX_BATCH_GRANT_SESSIONS} sessions: untick ${rows.length - MAX_BATCH_GRANT_SESSIONS}, then do the rest in a second batch.`
    : grants.loading
      ? 'Reading the bypasses of the sessions...'
      : chosen.length === 0
        ? 'Tick the bypasses to remove.'
        : chosen.length > MAX_BATCH_REVOKE_ITEMS
          ? `A batch removes at most ${MAX_BATCH_REVOKE_ITEMS} bypasses: untick ${chosen.length - MAX_BATCH_REVOKE_ITEMS}.`
          : '';

  // A new choice is a new request: the same id would make the server answer the previous results.
  const setTick = (keys: readonly string[], on: boolean): void => {
    setTicked((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (on) {
          next.add(key);
        } else {
          next.delete(key);
        }
      }
      return next;
    });
    setRequestId(newRequestId());
  };

  const submit = async (): Promise<void> => {
    if (block !== '' || busy) {
      return;
    }
    setBusy(true);
    setError('');
    const result = await runAction<BatchRevokeOk>(() => actions.removeBatchBypass({ requestId, items: chosen.map((entry) => ({ sessionId: entry.sessionId, grantId: entry.grant.id })) }));
    setBusy(false);
    if (!result.ok) {
      // The same requestId makes the next click safe: the server answers the earlier results, nothing is revoked twice.
      setError(result.text === '' ? '' : `${result.text.replace(/\.$/, '')}. If some bypasses were removed before the failure, pressing the button again is safe.`);
      return;
    }
    if (result.value.ok !== true || !Array.isArray(result.value.results)) {
      setError('The answer of the server has no results. Reload the page; if it persists, update agent-manager and restart app-core.');
      return;
    }
    setResults(result.value.results);
  };

  const title = `Remove bypasses from ${sessionsOf(rows.length)}`;

  if (results !== undefined) {
    return (
      <AppDialog
        title={title}
        size="wide"
        onClose={onClose}
        actions={
          <>
            <CopyButton iconOnly text={revokeResultsText(results)} label="Copy the results" />
            <ButtonAction variant="primary" label="Close" onClick={onClose} />
          </>
        }
      >
        <VerticalStack gap="gap-3" data-batch-results="">
          <Text live={true} data-batch-summary="" text={revokeSummaryText(results)} weight="medium" />
          <VerticalStack as="ul" ariaLabel="Results" gap="gap-0">
            {results.map((result) => {
              const look = STATUS_LOOK[result.status];
              return (
                <VerticalStack as="li" key={`${result.sessionId}|${result.grantId}`} data-result-status={result.status} gap="gap-0">
                  <HorizontalStack gap="gap-2" align="items-start">
                    <Icon aria-hidden="true" name={look.icon} tone={look.tone} />
                    <VerticalStack gap="gap-1">
                      <Text text={`${result.name}${result.category === '' ? '' : `: ${result.category}`}`} truncate />
                      <Text text={look.words} size="xs" tone={look.tone} />
                      {result.text === '' ? null : <Text text={result.text} size="xs" tone="muted" wrap="words" />}
                    </VerticalStack>
                  </HorizontalStack>
                </VerticalStack>
              );
            })}
          </VerticalStack>
        </VerticalStack>
      </AppDialog>
    );
  }

  return (
    <AppDialog
      title={title}
      size="wide"
      onClose={onClose}
      dismissible={!busy}
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={busy} />
          <Tooltip content={block === '' ? 'Asks the PIN once for the whole batch' : block}>
            <ButtonAction variant="danger" type="submit" form={formId} icon="shield-minus" label={chosen.length === 0 ? 'Remove bypasses' : `Remove ${bypassesOf(chosen.length)}`} loading={busy} disabled={block !== '' || busy} />
          </Tooltip>
        </>
      }
    >
      <FormScope
        id={formId}
        onSubmit={() => {
          void submit();
        }}
      >
        <VerticalStack gap="gap-3">
          <Text text="Tick the bypasses to remove: the guardrail applies again to that session at once. You are asked for your PIN once, when you confirm." size="sm" />
          {grants.loading ? (
            <Text live={true} text={`Reading the bypasses: ${grants.done} of ${grants.total} sessions...`} size="sm" tone="muted" />
          ) : null}
          <ReadProblems variant="danger" intro="" outro="The bypasses of these sessions are not listed below." problems={grants.problems} />
          {grants.loading || grants.empty.length === 0 ? null : <Text text={`${grants.empty.join(', ')} ${grants.empty.length === 1 ? 'has' : 'have'} no active bypass.`} size="sm" tone="muted" />}
          {!grants.loading && grants.entries.length === 0 && grants.problems.length === 0 ? <Banner variant="info">None of the selected sessions has an active bypass: there is nothing to remove.</Banner> : null}
          <VerticalStack gap="gap-3">
            {groups.map((group) => {
              const keys = group.entries.map(keyOf);
              const all = keys.every((key) => ticked.has(key));
              const some = keys.some((key) => ticked.has(key));
              return (
                <VerticalStack as="section" key={group.category} role="group" ariaLabel={group.category} gap="gap-0">
                  <HorizontalStack gap="gap-2" align="items-center">
                    <Checkbox aria-label={`Select all ${group.category} bypasses`} checked={all} indeterminate={some && !all} disabled={busy} onChange={() => setTick(keys, !all)} />
                    <Text text={group.category} weight="medium" truncate />
                    <Text text={bypassesOf(group.entries.length)} size="xs" tone="muted" />
                  </HorizontalStack>
                  <VerticalStack as="ul" gap="gap-0">
                    {group.entries.map((entry) => (
                      <HorizontalStack as="li" key={keyOf(entry)} data-grant={entry.grant.id} gap="gap-2" align="items-start">
                        <Checkbox aria-label={`Remove ${group.category} of ${entry.name}`} checked={ticked.has(keyOf(entry))} disabled={busy} onChange={() => setTick([keyOf(entry)], !ticked.has(keyOf(entry)))} />
                        <VerticalStack gap="gap-1">
                          <Text text={entry.name} truncate />
                          <Text text={grantWords(entry.grant)} size="xs" tone="muted" wrap="words" />
                        </VerticalStack>
                      </HorizontalStack>
                    ))}
                  </VerticalStack>
                </VerticalStack>
              );
            })}
          </VerticalStack>
          {chosen.length === 0 ? null : <Text text={revokeConfirmLine(chosen)} weight="medium" />}
          {tooMany || (block !== '' && !grants.loading && chosen.length > MAX_BATCH_REVOKE_ITEMS) ? <Text text={block} size="xs" tone="warning" /> : null}
          {error === '' ? null : <Banner variant="danger">{error}</Banner>}
          {busy ? (
            <HorizontalStack gap="gap-2" align="items-center">
              <Icon aria-hidden="true" name="loader-circle" spin />
              <Text live={true} text="Waiting for the PIN and the plugin..." size="sm" tone="muted" />
            </HorizontalStack>
          ) : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
