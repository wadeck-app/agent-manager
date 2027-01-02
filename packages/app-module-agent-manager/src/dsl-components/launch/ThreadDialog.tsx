import { useId, useState } from 'react';
import { failureText, runAction } from '../data/http.js';
import { useFeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import type { AgentRow } from '../data/types.js';
import { MAX_NAME_CHARS } from '../logic/forms/launchForm.js';
import { isOwned } from '../logic/owned.js';
import { THREAD_MEANING, quoteIsLong, quotePreview, shortMessage, threadBody, threadLimitLine } from '../logic/forms/threadForm.js';
import { useDaemonDown } from '../owned/DaemonState.js';
import { useLiveThreads } from '../owned/bar/LiveThreads.js';
import { useOwnedSession } from '../owned/session/useOwnedSession.js';
import { DaemonNotRunning } from './daemon/DaemonNotRunning.js';
import { ModelModeOptions } from './fields/ModelModeOptions.js';
import { threadNameOf } from '../shared.js';
import type { OwnedSessionDto, OwnedSessionResponse } from '../shared.js';
import { Banner, ButtonAction, FetchSpinner, FieldText, FormScope, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { AppDialog } from '../ui/popup/AppDialog.js';

export interface ThreadDialogProps {
  /** The session the thread branches from (owned or discovered). */
  session: AgentRow;
  /** The message the thread stops at: the transcript uuid of the log row and its text. */
  anchor: { uuid: string; text: string };
  onClose: () => void;
  /** The daemon started the thread: the record it returned (the page lists and selects it). */
  onStarted: (session: OwnedSessionDto) => void;
}

/**
 * The Thread dialog, a compact Fork on one message: a title and one short line, the message as a two-line preview (show full on demand), a name, the model and
 * permission mode folded in "Options", the folder as a small muted line. The daemon being down is one compact line with its button. The page keeps it open through
 * the address (`?thread=<message id>`, see detail/log/thread/useThreadParam.ts), so a reload or a pasted link reopens it. Model and mode start at the ones of the source when it is an owned session (its record
 * knows them; the button waits until the record is read, so nothing is sent from a guess), else Claude Code decides. The cap of live threads shows as a caption
 * from two on and as an error (the start is off) when it is reached; the refusals of the daemon (unknown message) are shown with their fix and the dialog stays open.
 */
export function ThreadDialog({ session, anchor, onClose, onStarted }: ThreadDialogProps) {
  const formId = useId();
  const actions = useFeedActions();
  const needsRecord = isOwned(session) && (session.host === 'stream-json' || session.host === 'bg');
  const { dto, error: readError } = useOwnedSession(session.sessionId, session.ownedState, needsRecord);
  const recordPending = needsRecord && dto === undefined;
  const [name, setName] = useState(threadNameOf(anchor.text));
  const [chosenModel, setChosenModel] = useState<string | undefined>(undefined);
  const [chosenMode, setChosenMode] = useState<string | undefined>(undefined);
  const [full, setFull] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const model = chosenModel ?? dto?.model ?? '';
  const mode = chosenMode ?? dto?.permissionMode ?? '';
  const nameText = name.trim().length > MAX_NAME_CHARS ? `The name has ${name.trim().length} characters, the limit is ${MAX_NAME_CHARS}.` : '';
  // The daemon is known to be down: nothing can start, said with the fix instead of a click that fails.
  const daemonDown = useDaemonDown();
  const limit = threadLimitLine(useLiveThreads(session.sessionId));
  const blocked = starting || nameText !== '' || recordPending || daemonDown || limit?.tone === 'error';
  const long = quoteIsLong(anchor.text);
  const known = dto?.model !== undefined || dto?.permissionMode !== undefined;

  const start = async (): Promise<void> => {
    if (blocked) {
      return;
    }
    setStarting(true);
    setError('');
    const result = await runAction<OwnedSessionResponse>(() => actions.forkOwned(threadBody({ sourceSessionId: session.sessionId, atMessageId: anchor.uuid, atMessageQuote: shortMessage(anchor.text), name, model, permissionMode: mode })));
    setStarting(false);
    if (!result.ok) {
      setError(result.text);
      return;
    }
    if (!result.value.ok) {
      setError(failureText(result.value, 200));
      return;
    }
    onStarted(result.value.session);
    onClose();
  };

  return (
    <AppDialog
      title="Start a side thread"
      onClose={onClose}
      dismissible={!starting}
      size="narrow"
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={starting} ariaLabel="Cancel" />
          {/* Icon "git-branch" (lucide): a thread branches off the conversation at one message. It is not "message-square-plus" (what the user rejected: it reads as "new message"),
              nor "git-fork" (the header's Fork, the whole session) nor "message-square-share" (the per-message button that opens this dialog). */}
          <ButtonAction variant="primary" type="submit" form={formId} icon="git-branch" label="Start thread" loading={starting} disabled={blocked} ariaLabel="Start thread" />
        </>
      }
    >
      <FormScope
        id={formId}
        onSubmit={() => {
          void start();
        }}
      >
        <VerticalStack gap="gap-3">
          <Text text={THREAD_MEANING} size="sm" />
          <VerticalStack gap="gap-1">
            {/* The quote: a two-line preview (quotePreview), the whole text on demand. */}
            <Text
              text={full ? anchor.text.trim() : quotePreview(anchor.text)}
              data={{ 'thread-quote': '' }}
              size="sm"
              block
            />
            {long ? (
              <ButtonAction variant="link" underline="always" size="xs" ariaExpanded={full} onClick={() => setFull(!full)} label={full ? 'Show less' : 'Show full'} ariaLabel={full ? 'Show less' : 'Show full'} />
            ) : null}
          </VerticalStack>
          {daemonDown ? <DaemonNotRunning compact what="start a thread" enables="Start thread" /> : null}
          {recordPending && !daemonDown ? (readError !== '' ? <Banner variant="danger">{`The daemon record of this session could not be read, so the thread stays off: its model and permission mode are not known. ${readError}`}</Banner> : <Text text="Reading the model and permission mode of this session..." live size="sm" tone="muted" />) : null}

          <FieldText label="Name" value={name} onChange={setName} disabled={starting} autoComplete="off" error={nameText} />

          <ModelModeOptions
            model={model}
            mode={mode}
            onModel={setChosenModel}
            onMode={setChosenMode}
            known={known}
            changed={chosenModel !== undefined || chosenMode !== undefined}
            busy={starting}
            hint={known ? 'The thread starts with the model and permission mode this session was launched with (or the last mode you set). Open to change them.' : 'This session does not tell its model or permission mode, so Claude Code decides unless you choose one. Open to choose.'}
          />

          <Tooltip content={`Folder: ${session.cwd}`} describe={false} shrinkable capped>
            <Text text={`Folder: ${session.cwd}`} data={{ 'tip-fit': '' }} size="xs" tone="muted" truncate />
          </Tooltip>
          {limit === undefined ? null : limit.tone === 'caption' ? (
            <Text data={{ 'thread-limit': 'caption' }} text={limit.text} size="xs" tone="muted" />
          ) : (
            <VerticalStack data-thread-limit="error">
              <Text text={limit.text} live="assertive" size="sm" tone="danger" />
            </VerticalStack>
          )}
          {error !== '' ? <Banner variant="danger">{error}</Banner> : null}
          {starting ? (
            <VerticalStack gap="gap-2" align="items-start">
              <FetchSpinner loading />
              <Text text="Starting Claude Code on the conversation up to this message..." live size="sm" tone="muted" />
            </VerticalStack>
          ) : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
