import { Banner, ButtonAction, CopyButton, FieldText, FormScope, SegmentedControl, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useState } from 'react';
import { runAction } from '../data/http.js';
import type { AgentRow } from '../data/types.js';
import { useFeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { MODE_CHOICES, rationaleOf, rationaleProblem } from '../logic/grantForm.js';
import type { BatchGrantResult, BatchGrantsOk, GrantModeDto } from '../shared.js';
import { AppDialog } from '../ui/AppDialog.js';
import { CategoryField } from '../ui/CategoryField.js';
import { BatchGrantResults } from './BatchGrantResults.js';
import { grantBlockText, grantConfirmLine, grantResultsText, retryableGrantIds, sessionsOf } from './batchBypass.js';
import { ReadProblems } from './ReadProblems.js';
import { SessionNames } from './SessionNames.js';
import { useBatchRules } from './useBatchReads.js';

/** A new id for one request (a click on the same button again after a failure reuses it: the server then never grants twice). */
function newRequestId(): string {
  return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface BatchAddBypassDialogProps {
  /** The selected sessions, in the order of the list. */
  rows: readonly AgentRow[];
  onClose: () => void;
}

/**
 * Add the same bypass to the selected sessions (threat-model T-24). The categories offered are the ones a bypass can lift in EVERY selected folder (one rules read per
 * distinct folder); the server checks each session against its own folder again and refuses one by one. One PIN prompt covers the batch (the route is sensitive), and
 * the PIN token lives 10 minutes: when it expires the server stops, the rest is listed as not attempted, and Retry the rest is a click of the user, never automatic.
 */
export function BatchAddBypassDialog({ rows, onClose }: BatchAddBypassDialogProps) {
  const formId = useId();
  const rules = useBatchRules(rows);
  const actions = useFeedActions();
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<GrantModeDto>('once');
  const [reason, setReason] = useState('');
  const [requestId, setRequestId] = useState(newRequestId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<BatchGrantResult[] | undefined>(undefined);

  // One category on offer is the choice; with several, none is chosen until the user picks one (a guardrail is never lifted by default).
  const category = chosen !== undefined && rules.categories.some((rule) => rule.name === chosen) ? chosen : rules.categories.length === 1 ? (rules.categories[0]?.name ?? '') : '';
  const problem = reason === '' ? '' : rationaleProblem(reason);
  const structural = grantBlockText({ count: rows.length, category, reasonProblem: '', loading: rules.loading, choices: rules.categories.length });
  const block = structural !== '' ? structural : rationaleProblem(reason);

  // A new choice is a new request: the same id would make the server answer the previous results.
  const change = <T,>(set: (value: T) => void) => (value: T): void => {
    set(value);
    setRequestId(newRequestId());
  };

  const send = async (ids: readonly string[], id: string): Promise<void> => {
    setBusy(true);
    setError('');
    const result = await runAction<BatchGrantsOk>(() => actions.addBatchBypass({ requestId: id, category, mode, rationale: rationaleOf(reason), sessions: [...ids] }));
    setBusy(false);
    if (!result.ok) {
      // No answer: the batch may have been done in part. The same requestId makes the next click safe (the server answers the earlier results, nothing is granted twice).
      setError(result.text === '' ? '' : `${result.text.replace(/\.$/, '')}. If some bypasses were made before the failure, pressing the button again is safe: nothing is granted twice.`);
      return;
    }
    if (result.value.ok !== true || !Array.isArray(result.value.results)) {
      setError('The answer of the server has no results. Reload the page; if it persists, update agent-manager and restart app-core.');
      return;
    }
    const answered = result.value.results;
    setResults((previous) => (previous === undefined ? answered : previous.map((old) => answered.find((fresh) => fresh.sessionId.toLowerCase() === old.sessionId.toLowerCase()) ?? old)));
  };

  const retry = (): void => {
    if (results === undefined) {
      return;
    }
    const ids = retryableGrantIds(results);
    const next = newRequestId();
    setRequestId(next);
    void send(ids, next);
  };

  const names = rows.map((row) => row.displayName);
  const title = `Add a bypass to ${sessionsOf(rows.length)}`;

  if (results !== undefined) {
    const retryable = retryableGrantIds(results);
    const onlyNotAttempted = results.filter((result) => retryable.includes(result.sessionId)).every((result) => result.status === 'not-attempted');
    return (
      <AppDialog
        title={title}
        size="wide"
        onClose={onClose}
        dismissible={!busy}
        actions={
          <>
            <CopyButton iconOnly text={grantResultsText(results)} label="Copy the results" />
            {retryable.length > 0 ? <ButtonAction variant="secondary" loading={busy} disabled={busy} label={`Retry the ${retryable.length} ${onlyNotAttempted ? 'not attempted' : 'stopped by the PIN'}`} onClick={retry} /> : null}
            <ButtonAction variant="primary" label="Close" disabled={busy} onClick={onClose} />
          </>
        }
      >
        <BatchGrantResults results={results} error={error} busy={busy} />
      </AppDialog>
    );
  }

  return (
    <AppDialog
      title={title}
      size="wide"
      onClose={onClose}
      dismissible={!busy}
      dirty={reason !== ''}
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={busy} />
          <ButtonAction variant="primary" type="submit" form={formId} icon="shield-plus" label="Add bypass" loading={busy} disabled={block !== '' || busy} disabledReason={block === '' ? undefined : block} />
        </>
      }
    >
      <FormScope
        id={formId}
        onSubmit={() => {
          if (block === '' && !busy) {
            void send(
              rows.map((row) => row.sessionId),
              requestId,
            );
          }
        }}
      >
        <VerticalStack gap="gap-3">
          <Text text="Lift one guardrail for these sessions only. You are asked for your PIN once, when you confirm." />
          <SessionNames names={names} />
          {rules.loading ? <Spinner size="sm" label={`Reading the categories from the plugin: ${rules.done} of ${rules.total} ${rules.total === 1 ? 'folder' : 'folders'}...`} /> : null}
          <ReadProblems
            variant="warning"
            intro={`The categories could not be read for ${sessionsOf(rules.problems.reduce((total, item) => total + item.names.length, 0))}.`}
            outro="They are not part of the list below; the server refuses them one by one if they stay in the batch."
            problems={rules.problems}
          />
          <CategoryField categories={rules.categories} value={category} onChange={change(setChosen)} disabled={busy || rules.categories.length === 0} description="Only categories that can be bypassed in every selected folder are listed." />
          <VerticalStack gap="gap-1">
            <Text text="Duration" weight="medium" />
            <SegmentedControl ariaLabel="Duration" size="sm" options={MODE_CHOICES.map((choice) => ({ value: choice.value, label: choice.label, tooltip: choice.meaning }))} value={mode} onChange={(value) => change(setMode)(value as GrantModeDto)} disabled={busy} />
          </VerticalStack>
          <FieldText label="Reason" value={reason} onChange={change(setReason)} disabled={busy} autoComplete="off" error={problem} description="Optional. It is stored as plain text and shown in the plugin journal of every session." />
          {category === '' ? null : <Text text={grantConfirmLine(category, mode, rows.length)} weight="medium" />}
          {structural === '' || rules.loading ? null : <Text text={structural} tone="warning" size="xs" />}
          {error === '' ? null : <Banner variant="danger">{error}</Banner>}
          {busy ? <Spinner size="sm" label="Waiting for the PIN and the plugin..." /> : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
