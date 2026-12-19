import { Banner, ButtonAction, FieldText, FormScope, SegmentedControl, Spinner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useMemo, useState } from 'react';
import { addableCategories, AppDialog, CategoryField, confirmLine, failureText, MODE_CHOICES, rationaleOf, rationaleProblem, runAction, type AgentRow, type GrantAddedDto, type GrantModeDto } from '../deps.js';
import { useFeedActions } from './GuardrailsFeedContext.js';
import type { RulesState } from './useSessionRules.js';

export interface AddBypassDialogProps {
  session: AgentRow;
  /** The folder the plugin will be asked about (the one the list reported, else the session's). */
  folder: string;
  rules: RulesState;
  onClose: () => void;
  /** The bypass was made: its answer (the panel shows it and reloads the list). */
  onAdded: (added: GrantAddedDto) => void;
}

/**
 * Add a bypass for this session (threat-model T-23): the category (only the ones a bypass can lift, each with what the guardrail does now, alphabetical in an
 * autocompleted list), the duration, a reason for the plugin journal, and the sentence that is confirmed. The route is PIN-gated: the shell asks for the PIN when
 * the button is pressed. A refusal keeps the dialog open with the server's words and the choices as they were, so a retry is one click.
 */
export function AddBypassDialog({ session, folder, rules, onClose, onAdded }: AddBypassDialogProps) {
  const formId = useId();
  const actions = useFeedActions();
  const categories = useMemo(() => (rules.kind === 'ok' ? addableCategories(rules.data.categories) : []), [rules]);
  // The category that blocked this session the most is the likely one; with a single category on offer it is the choice; else the user picks (nothing is lifted by default).
  const blocked = session.guardrailBlocks?.categories.find((item) => categories.some((rule) => rule.name === item.category))?.category;
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<GrantModeDto>('once');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const category = chosen ?? blocked ?? (categories.length === 1 ? (categories[0]?.name ?? '') : '');
  const problem = reason === '' ? '' : rationaleProblem(reason);
  const ready = rules.kind === 'ok' && category !== '' && problem === '';
  // A problem with the reason is already said under its field.
  const notReady = category === '' && categories.length > 0 ? 'Choose the category to bypass.' : undefined;
  const sessionName = session.displayName;

  const submit = async (): Promise<void> => {
    if (!ready || busy) {
      return;
    }
    setBusy(true);
    setError('');
    const result = await runAction<GrantAddedDto | { ok: false; error: { message: string; hint: string } }>(() => actions.addBypass({ sessionId: session.sessionId, category, mode, rationale: rationaleOf(reason) }));
    setBusy(false);
    if (!result.ok) {
      setError(result.text);
      return;
    }
    if (!result.value.ok) {
      setError(failureText(result.value, 200));
      return;
    }
    onAdded(result.value);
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
          <Text text="Lift one guardrail for this session only. You are asked for your PIN when you confirm." />
          {rules.kind === 'loading' ? <Spinner size="sm" label="Reading the categories from the plugin..." /> : null}
          {rules.kind === 'error' ? <Banner variant="danger">{`The categories could not be read from the plugin: ${rules.text}`}</Banner> : null}
          {rules.kind === 'ok' && categories.length === 0 ? <Banner variant="warning">The plugin lists no category that a bypass can lift for this folder.</Banner> : null}
          <CategoryField categories={categories} value={category} onChange={setChosen} disabled={busy || categories.length === 0} />
          <SegmentedControl ariaLabel="Duration" size="sm" options={MODE_CHOICES.map((choice) => ({ value: choice.value, label: choice.label, tooltip: choice.meaning }))} value={mode} onChange={(value) => setMode(value as GrantModeDto)} disabled={busy} />
          <FieldText label="Reason" value={reason} onChange={setReason} disabled={busy} autoComplete="off" error={problem} description="Optional. It is stored as plain text and shown in the plugin journal." />
          {category === '' ? null : <Text text={confirmLine(category, mode, sessionName, folder)} weight="medium" />}
          {error === '' ? null : <Banner variant="danger">{error}</Banner>}
          {busy ? <Spinner size="sm" label="Waiting for the PIN and the plugin..." /> : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
