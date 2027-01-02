import { Banner, ButtonAction, CopyButton, FieldText, FormScope, SegmentedControl, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useEffect, useId, useRef, useState } from 'react';
import { runAction } from '#dsl-components/data/http.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { MODE_CHOICES, modeWords, rationaleOf, rationaleProblem, stillOffered } from '#dsl-components/logic/forms/grantForm.js';
import type { BatchGrantResult, BatchGrantsOk, GrantModeDto } from '#dsl-components/shared.js';
import { AppDialog } from '#dsl-components/ui/popup/AppDialog.js';
import { CategoryField } from '#dsl-components/ui/CategoryField.js';
import { GrantSummary } from '#dsl-components/ui/marks/GrantSummary.js';
import { BatchGrantResults } from './BatchGrantResults.js';
import { grantBlockText, grantConfirmLine, grantResultsText, mergeGrantResults, retryableGrants, retryGroups, sessionsOf } from './batchBypass.js';
import type { BypassChoice } from '#dsl-components/logic/urls/bypassUrl.js';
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
  /** The choices the address held (a link reopens the dialog with them). */
  initial?: { categories?: string[]; mode?: GrantModeDto };
  /** What the address holds that could not be used (a session that does not exist any more...): shown as a warning, never silent. */
  notes?: readonly string[];
  /** Called with the choices at mount and at every change, so the address can follow. */
  onChoice?: (choice: BypassChoice) => void;
}

/**
 * Add the same bypasses (one or SEVERAL categories) to the selected sessions (threat-model T-24, T-37). The categories offered are the ones a bypass can lift in EVERY
 * selected folder (one rules read per distinct folder); the server checks each session and category against its own folder again and refuses pair by pair. One PIN prompt
 * covers the batch (the route is sensitive), and the PIN token lives 10 minutes: when it expires the server stops, the rest is listed as not attempted, and Retry the
 * rest is a click of the user, never automatic (one request per category, so a pair that was granted is never asked again).
 */
export function BatchAddBypassDialog({ rows, onClose, initial, notes = [], onChoice }: BatchAddBypassDialogProps) {
  const formId = useId();
  const rules = useBatchRules(rows);
  const actions = useFeedActions();
  const [chosen, setChosen] = useState<string[] | undefined>(initial?.categories);
  const [mode, setMode] = useState<GrantModeDto>(initial?.mode ?? 'once');
  const [reason, setReason] = useState('');
  const [requestId, setRequestId] = useState(newRequestId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<BatchGrantResult[] | undefined>(undefined);

  // One category on offer is the choice; with several, none is chosen until the user picks (a guardrail is never lifted by default). A chosen one that the offer lost
  // (the selection of sessions changed the folders read) is dropped.
  const selected = chosen !== undefined ? stillOffered(chosen, rules.categories) : rules.categories.length === 1 ? rules.categories.map((rule) => rule.name) : [];
  const problem = reason === '' ? '' : rationaleProblem(reason);
  const structural = grantBlockText({ count: rows.length, categories: selected, reasonProblem: '', loading: rules.loading, choices: rules.categories.length });
  const block = structural !== '' ? structural : rationaleProblem(reason);

  // The address follows the choices (a ref: the callback of the page changes with every address).
  const choiceRef = useRef(onChoice);
  choiceRef.current = onChoice;
  useEffect(() => {
    choiceRef.current?.({ categories: chosen, mode });
  }, [chosen, mode]);
  // A chosen category that the plugin does not offer for these sessions is dropped from the choice: said, not silent.
  const dropped = rules.loading || chosen === undefined ? [] : chosen.filter((name) => !rules.categories.some((rule) => rule.name === name));

  // A new choice is a new request: the same id would make the server answer the previous results.
  const change = <T,>(set: (value: T) => void) => (value: T): void => {
    set(value);
    setRequestId(newRequestId());
  };

  /** One request; true when the server answered with results (they are merged into the list). */
  const send = async (ids: readonly string[], categories: readonly string[], id: string): Promise<boolean> => {
    setBusy(true);
    setError('');
    const result = await runAction<BatchGrantsOk>(() => actions.addBatchBypass({ requestId: id, categories: [...categories], mode, rationale: rationaleOf(reason), sessions: [...ids] }));
    setBusy(false);
    if (!result.ok) {
      // No answer: the batch may have been done in part. The same requestId makes the next click safe (the server answers the earlier results, nothing is granted twice).
      setError(result.text === '' ? '' : `${result.text.replace(/\.$/, '')}. If some bypasses were made before the failure, pressing the button again is safe: nothing is granted twice.`);
      return false;
    }
    if (result.value.ok !== true || !Array.isArray(result.value.results)) {
      setError('The answer of the server has no results. Reload the page; if it persists, update agent-manager and restart app-core.');
      return false;
    }
    const answered = result.value.results;
    setResults((previous) => (previous === undefined ? answered : mergeGrantResults(previous, answered)));
    return true;
  };

  // One request per category (its sessions): a request is sessions x categories, so one request for several categories could grant a granted pair again. The PIN token
  // lives 10 minutes: the requests after the first reuse it. The first request that gets no answer stops the rest, whose pairs stay as they were.
  const retry = async (): Promise<void> => {
    if (results === undefined) {
      return;
    }
    for (const group of retryGroups(results)) {
      const next = newRequestId();
      setRequestId(next);
      if (!(await send(group.sessionIds, [group.category], next))) {
        return;
      }
    }
  };

  // The list holds the categories bypassable in EVERY folder; the hint appears only when that left some out (a standing "only the common ones are listed" says nothing).
  const notShared = rules.loading || rules.notShared.length === 0 ? undefined : `${rules.notShared.join(', ')}: not listed, not bypassable in every selected folder.`;
  const names = rows.map((row) => row.displayName);
  const title = `Add a bypass to ${sessionsOf(rows.length)}`;

  if (results !== undefined) {
    const retryable = retryableGrants(results);
    const onlyNotAttempted = retryable.every((result) => result.status === 'not-attempted');
    return (
      <AppDialog
        title={title}
        size="wide"
        onClose={onClose}
        dismissible={!busy}
        actions={
          <>
            <CopyButton iconOnly text={grantResultsText(results)} label="Copy the results" />
            {retryable.length > 0 ? <ButtonAction variant="secondary" loading={busy} disabled={busy} label={`Retry the ${retryable.length} ${onlyNotAttempted ? 'not attempted' : 'stopped by the PIN'}`} onClick={() => void retry()} /> : null}
            <ButtonAction variant="primary" label="Close" disabled={busy} onClick={onClose} />
          </>
        }
      >
        <BatchGrantResults results={results} error={error} />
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
              selected,
              requestId,
            );
          }
        }}
      >
        <VerticalStack gap="gap-3">
          {notes.length === 0 ? null : (
            <Banner variant="warning">
              <VerticalStack gap="gap-1" as="ul" ariaLabel="About the link">
                {notes.map((note) => (
                  <VerticalStack key={note} as="li" gap="gap-0">
                    <Text text={note} />
                  </VerticalStack>
                ))}
              </VerticalStack>
            </Banner>
          )}
          <SessionNames names={names} />
          {rules.loading ? <Spinner size="sm" label={`Reading the categories from the plugin: ${rules.done} of ${rules.total} ${rules.total === 1 ? 'folder' : 'folders'}...`} /> : null}
          <ReadProblems
            variant="warning"
            intro={`The categories could not be read for ${sessionsOf(rules.problems.reduce((total, item) => total + item.names.length, 0))}.`}
            outro="They are not part of the list below; the server refuses them one by one if they stay in the batch."
            problems={rules.problems}
          />
          <CategoryField categories={rules.categories} value={selected} onChange={change(setChosen)} disabled={busy || rules.categories.length === 0} description={notShared} />
          <SegmentedControl ariaLabel="Duration" size="sm" options={MODE_CHOICES.map((choice) => ({ value: choice.value, label: choice.label, tooltip: choice.meaning }))} value={mode} onChange={(value) => change(setMode)(value as GrantModeDto)} disabled={busy} />
          <FieldText label="Reason (optional)" value={reason} onChange={change(setReason)} disabled={busy} autoComplete="off" error={problem} title="Optional. Stored as plain text and shown in the plugin journal of every session." />
          {dropped.length === 0 ? null : <Text text={`${dropped.join(', ')} ${dropped.length === 1 ? 'is' : 'are'} not offered for these sessions and ${dropped.length === 1 ? 'was' : 'were'} dropped.`} tone="warning" size="xs" />}
          {selected.length === 0 ? null : <GrantSummary categories={selected} duration={modeWords(mode)} target={sessionsOf(rows.length)} sentence={grantConfirmLine(selected, mode, rows.length)} />}
          {structural === '' || rules.loading ? null : <Text text={structural} tone="warning" size="xs" />}
          {error === '' ? null : <Banner variant="danger">{error}</Banner>}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
