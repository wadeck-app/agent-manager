import { useId, useState } from 'react';
import { failureText, requestJson } from '../data/http.js';
import type { AgentRow } from '../data/types.js';
import { FORK_MEANING, forkBody, forkBusyWarning, forkNameDefault, modelAliasOf } from '../logic/forkForm.js';
import { MAX_NAME_CHARS } from '../logic/launchForm.js';
import { isOwned } from '../logic/owned.js';
import { useDaemonDown } from '../owned/DaemonState.js';
import { useOwnedSession } from '../owned/useOwnedSession.js';
import { DaemonNotRunning } from './DaemonNotRunning.js';
import { ModelModeOptions } from './ModelModeOptions.js';
import type { OwnedSessionDto, OwnedSessionResponse } from '../shared.js';
import { Banner, ButtonAction, FieldText, HorizontalStack, Icon, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { AppDialog } from '../ui/AppDialog.js';
import { TIP_FIT } from '../ui/tipWrap.js';

export interface ForkDialogProps {
  /** The session to fork (owned or discovered). */
  session: AgentRow;
  onClose: () => void;
  /** The daemon started the fork: the record it returned (the page lists and selects it). */
  onForked: (session: OwnedSessionDto) => void;
}

/**
 * The Fork dialog, laid out like the Thread dialog: one sentence, a name ("fork of <name>"), the model and permission mode folded in "Options", the folder as a
 * small muted line. The fork is always a Web session (X1) in the folder of the source. Model and mode start at the ones of the source when it is an owned
 * session (its record knows them; Fork waits until the record is read, so nothing is sent from a guess), else "Claude Code decides" (a discovered session does
 * not tell its model id or its mode): only a choice of the user is sent. A working source gets a warning: the fork starts from the transcript as written so far.
 */
export function ForkDialog({ session, onClose, onForked }: ForkDialogProps) {
  const formId = useId();
  // The record of an owned session (model, mode at launch); a discovered session has none.
  const needsRecord = isOwned(session) && (session.host === 'stream-json' || session.host === 'bg');
  const { dto, error: readError } = useOwnedSession(session.sessionId, session.ownedState, needsRecord);
  const recordPending = needsRecord && dto === undefined;
  // undefined: the user did not touch the field, it follows the source (the record arrives after the dialog opens).
  const [name, setName] = useState(forkNameDefault(session));
  const [chosenModel, setChosenModel] = useState<string | undefined>(undefined);
  const [chosenMode, setChosenMode] = useState<string | undefined>(undefined);
  const [forking, setForking] = useState(false);
  const [error, setError] = useState('');

  const model = chosenModel ?? dto?.model ?? '';
  const mode = chosenMode ?? dto?.permissionMode ?? '';
  const nameText = name.trim().length > MAX_NAME_CHARS ? `The name has ${name.trim().length} characters, the limit is ${MAX_NAME_CHARS}.` : '';
  // The daemon is known to be down: nothing can start, said with the fix instead of a click that fails.
  const daemonDown = useDaemonDown();
  const blocked = forking || nameText !== '' || recordPending || daemonDown;
  const rowFamily = modelAliasOf(session.model);
  const busyWarning = forkBusyWarning(session);
  const known = dto?.model !== undefined || dto?.permissionMode !== undefined;
  // The long explanation is the tooltip of the Options line, never text of the dialog.
  const hint = known
    ? 'The fork starts with the model and permission mode this session was launched with (or the last mode you set). Open to change them.'
    : rowFamily !== ''
      ? `Claude Code decides. This session shows ${session.model?.displayName ?? rowFamily}: pick ${rowFamily} to stay in that family (an alias is the latest model of it).`
      : 'This session does not tell its model or permission mode, so Claude Code decides unless you choose one. Open to choose.';

  const fork = async (): Promise<void> => {
    if (blocked) {
      return;
    }
    setForking(true);
    setError('');
    const result = await requestJson<OwnedSessionResponse>('/owned/fork', { method: 'POST', body: forkBody({ sourceSessionId: session.sessionId, name, model, permissionMode: mode }) });
    setForking(false);
    if (!result.ok) {
      setError(result.text);
      return;
    }
    if (!result.value.ok) {
      setError(failureText(result.value, 200));
      return;
    }
    onForked(result.value.session);
    onClose();
  };

  return (
    <AppDialog
      title={`Fork ${session.displayName}`}
      onClose={onClose}
      dismissible={!forking}
      size="narrow"
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={forking} />
          <ButtonAction variant="primary" type="submit" form={formId} icon="git-fork" label="Fork" loading={forking} disabled={blocked} />
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          void fork();
        }}
      >
        <VerticalStack gap="gap-3">
          <Text text={FORK_MEANING} size="sm" />
          {daemonDown ? <DaemonNotRunning what="fork a session" enables="Fork" /> : null}
          {recordPending && !daemonDown ? (readError !== '' ? <Banner variant="danger">{`The daemon record of this session could not be read, so Fork stays off: its model and permission mode are not known. ${readError}`}</Banner> : <Text text="Reading the model and permission mode of this session..." size="sm" tone="muted" live />) : null}
          {busyWarning !== undefined ? <Banner variant="warning">{busyWarning}</Banner> : null}

          <FieldText label="Name" value={name} onChange={setName} disabled={forking} autoComplete="off" error={nameText} />

          <ModelModeOptions model={model} mode={mode} onModel={setChosenModel} onMode={setChosenMode} known={known} changed={chosenModel !== undefined || chosenMode !== undefined} busy={forking} hint={hint} />

          <Tooltip className={TIP_FIT} content={`Folder: ${session.cwd}`} describe={false}>
            <Text text={`Folder: ${session.cwd}`} size="xs" tone="muted" truncate data-tip-fit="true" />
          </Tooltip>
          {error !== '' ? <Banner variant="danger">{error}</Banner> : null}
          {forking ? (
            <HorizontalStack gap="gap-2" align="items-center">
              <Icon name="loader-circle" size="sm" spin />
              <Text text="Starting Claude Code on a copy of the conversation..." size="sm" tone="muted" live />
            </HorizontalStack>
          ) : null}
        </VerticalStack>
      </form>
    </AppDialog>
  );
}
