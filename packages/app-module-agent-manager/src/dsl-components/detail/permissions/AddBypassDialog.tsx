import { Banner, ButtonAction, FieldText, FormScope, SegmentedControl, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useMemo, useState } from 'react';
import { addableCategories, AppDialog, CategoryField, confirmLine, failureText, GrantSummary, grantProblemLines, MODE_CHOICES, modeWords, rationaleOf, rationaleProblem, runAction, stillOffered, type AgentRow, type GrantModeDto, type GrantsAddedDto } from '../deps.js';
import { useFeedActions } from './GuardrailsFeedContext.js';
import type { RulesState } from './useSessionRules.js';

export interface AddBypassDialogProps {
  session: AgentRow;
  /** The folder the plugin will be asked about (the one the list reported, else the session's). */
  folder: string;
  rules: RulesState;
  onClose: () => void;
  /** At least one bypass was made: the answer, one outcome per category (the panel shows them and reloads the list). */
  onAdded: (added: GrantsAddedDto) => void;
}

/**
 * Add bypasses for this session (threat-model T-23, T-37): one or SEVERAL categories (only the ones a bypass can lift, each with what the guardrail does now), the
 * duration, a reason for the plugin journal, and the sentence that is confirmed (it lists every category). The route is PIN-gated: the shell asks for the PIN once when the
 * button is pressed. When nothing was granted the dialog stays open with the server's words per category and the choices as they were, so a retry is one click; when some
 * were, the panel shows what was added and what was not.
 */
export function AddBypassDialog({ session, folder, rules, onClose, onAdded }: AddBypassDialogProps) {
  const formId = useId();
  const actions = useFeedActions();
  const categories = useMemo(() => (rules.kind === 'ok' ? addableCategories(rules.data.categories) : []), [rules]);
  // The category that blocked this session the most is the likely one; with a single category on offer it is the choice; else the user picks (nothing is lifted by default).
  const blocked = session.guardrailBlocks?.categories.find((item) => categories.some((rule) => rule.name === item.category))?.category;
  const [chosen, setChosen] = useState<string[] | undefined>(undefined);
  const [mode, setMode] = useState<GrantModeDto>('once');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const initial = blocked !== undefined ? [blocked] : categories.length === 1 ? categories.map((rule) => rule.name) : [];
  const selected = stillOffered(chosen ?? initial, categories);
  const problem = reason === '' ? '' : rationaleProblem(reason);
  const ready = rules.kind === 'ok' && selected.length > 0 && problem === '';
  // A problem with the reason is already said under its field.
  const notReady = selected.length === 0 && categories.length > 0 ? 'Choose at least one category to bypass.' : undefined;
  const sessionName = session.displayName;

  const submit = async (): Promise<void> => {
    if (!ready || busy) {
      return;
    }
    setBusy(true);
    setError('');
    setProblems([]);
    const result = await runAction<GrantsAddedDto | { ok: false; error: { message: string; hint: string } }>(() => actions.addBypass({ sessionId: session.sessionId, categories: selected, mode, rationale: rationaleOf(reason) }));
    setBusy(false);
    if (!result.ok) {
      setError(result.text);
      return;
    }
    if (!result.value.ok) {
      setError(failureText(result.value, 200));
      return;
    }
    if (result.value.results.some((item) => item.status === 'granted')) {
      onAdded(result.value);
      return;
    }
    // Nothing was granted: each category says why, and the choices stay for a retry.
    setProblems(grantProblemLines(result.value.results));
  };

  return (
    <AppDialog
      title="Add a bypass"
      onClose={onClose}
      dismissible={!busy}
      dirty={reason !== ''}
      size="narrow"
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={busy} />
          <ButtonAction variant="primary" type="submit" form={formId} icon="shield-plus" label="Add bypass" loading={busy} disabled={!ready || busy} disabledReason={notReady} />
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
          {rules.kind === 'loading' ? <Spinner size="sm" label="Reading the categories from the plugin..." /> : null}
          {rules.kind === 'error' ? <Banner variant="danger">{`The categories could not be read from the plugin: ${rules.text}`}</Banner> : null}
          {rules.kind === 'ok' && categories.length === 0 ? <Banner variant="warning">The plugin lists no category that a bypass can lift for this folder.</Banner> : null}
          <CategoryField categories={categories} value={selected} onChange={setChosen} disabled={busy || categories.length === 0} />
          <SegmentedControl ariaLabel="Duration" size="sm" options={MODE_CHOICES.map((choice) => ({ value: choice.value, label: choice.label, tooltip: choice.meaning }))} value={mode} onChange={(value) => setMode(value as GrantModeDto)} disabled={busy} />
          <FieldText label="Reason (optional)" value={reason} onChange={setReason} disabled={busy} autoComplete="off" error={problem} title="Optional. Stored as plain text and shown in the plugin journal." />
          {selected.length === 0 ? null : <GrantSummary categories={selected} duration={modeWords(mode)} target={sessionName.trim() === '' ? 'this session' : sessionName.trim()} targetTip={folder} sentence={confirmLine(selected, mode, sessionName, folder)} />}
          {error === '' ? null : <Banner variant="danger">{error}</Banner>}
          {problems.length === 0 ? null : (
            <Banner variant="danger">
              <VerticalStack gap="gap-1" as="ul" ariaLabel="Not granted">
                {problems.map((line) => (
                  <VerticalStack key={line} as="li" gap="gap-0">
                    <Text text={line} />
                  </VerticalStack>
                ))}
              </VerticalStack>
            </Banner>
          )}
          {busy ? <Spinner size="sm" label="Adding..." /> : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
