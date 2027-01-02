import { TOOL_CHOICES } from '../logic/forms/launchForm.js';
import type { ApiError, OwnedSessionDto } from '../shared.js';
import { Banner, ButtonAction, FieldText, FieldWrapper, FormScope, HorizontalStack, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { AppDialog } from '../ui/popup/AppDialog.js';
import { DaemonNotRunning } from './daemon/DaemonNotRunning.js';
import { HostChoices } from './fields/HostChoices.js';
import { ToolFields } from './fields/ToolFields.js';
import { useLaunchForm } from './fields/useLaunchForm.js';
import { FolderPicker } from '../folders/FolderPicker.js';

export interface NewSessionDialogProps {
  /** `ownedError` of GET /sessions: why the daemon cannot be asked, null when it answered. */
  ownedError: ApiError | null;
  ownedErrorText: string;
  onClose: () => void;
  /** The daemon accepted the launch: the session record it returned. */
  onLaunched: (session: OwnedSessionDto) => void;
}

/**
 * The New session dialog: where (folder), how it is hosted (Web session or Terminal session), the model and the permission mode, an optional name. The host,
 * model and mode are remembered (localStorage `agent-manager.launch.v1`); the folder and name are not. The whole state also lives in the address (logic/urls/launchUrl.ts:
 * `new`, `host`, `folder`, `model`, `perm`, `name`): a reload or a pasted link reopens the dialog with the same values, and a value of the address wins over the remembered
 * one (an unusable value is said at the top of the form). The folder is checked in the background (GET /folders/check): a path that does not exist, or that is a file,
 * is said under the field and keeps Launch disabled. A daemon that is not running is said with its fix and Launch stays disabled; any other problem with the daemon is
 * shown as the server wrote it. A refused launch is written in the dialog with its hint. The state is in `useLaunchForm`.
 */
export function NewSessionDialog({ ownedError, ownedErrorText, onClose, onLaunched }: NewSessionDialogProps) {
  const form = useLaunchForm({ ownedError, onClose, onLaunched });
  const { prefs, tool, launching, cwd, cwdText, folderText, folderCheck } = form;
  const toolName = TOOL_CHOICES.find((choice) => choice.id === tool)?.label ?? 'Claude Code';

  return (
    <AppDialog
      title="New session"
      onClose={onClose}
      dismissible={!launching}
      actions={
        <>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={launching} />
          <ButtonAction variant="primary" type="submit" form={form.formId} icon="rocket" label="Launch" loading={launching} disabled={form.blocked} {...(form.blockedReason === '' ? {} : { disabledReason: form.blockedReason })} />
        </>
      }
    >
      <FormScope
        id={form.formId}
        onSubmit={() => {
          void form.launch();
        }}
      >
        <VerticalStack gap="gap-4">
          {form.daemonDown ? <DaemonNotRunning /> : ownedError !== null ? <Banner variant="danger">{ownedErrorText !== '' ? ownedErrorText : `${ownedError.message}. ${ownedError.hint}`}</Banner> : null}
          {form.urlNotes.map((note) => (
            <Banner key={note} variant="warning">
              {note}
            </Banner>
          ))}

          <FieldWrapper label="Folder" error={cwdText !== '' ? cwdText : folderText} description="The absolute path of the project folder: type it, or choose it below. It must exist, and Claude Code asks for its trust the first time.">
            {(control) => (
              <FolderPicker
                inputId={control.id}
                value={cwd}
                onChange={form.setCwd}
                onPick={(pick) => form.setCwd(pick.path)}
                disabled={launching}
                invalid={cwdText !== '' || folderText !== ''}
                // violations-suppress: shared/no-out-of-repo-path an example of the path the user types, not a path the code reads
                placeholder="C:\Projects\shop"
              />
            )}
          </FieldWrapper>
          {folderCheck.status === 'failed' ? <Banner variant="warning">The folder could not be checked: {folderCheck.text} Launch is still possible: the daemon checks the folder too.</Banner> : null}

          <HostChoices hostKind={prefs.hostKind} disabled={launching} onChange={(hostKind) => form.change({ hostKind })} />
          <ToolFields prefs={prefs} tool={tool} models={form.models} modelOptions={form.modelOptions} disabled={launching} onChange={form.change} onTool={form.changeTool} />

          <FieldText label="Name (optional)" value={form.name} onChange={form.setName} disabled={launching} autoComplete="off" error={form.nameText} description={'Shown in the list instead of the folder name.'} />

          {prefs.hostKind === 'bg' ? (
            <Text data-bg-trust-note="" text="The folder must already be trusted by Claude Code: claude --bg refuses an untrusted folder. If it does, the error here says how to trust it (run claude once in that folder)." size="xs" tone="muted" />
          ) : null}
          {form.prefsNote !== '' ? <Banner variant="warning">{form.prefsNote}</Banner> : null}
          {form.modelDropNote !== '' ? <Banner variant="warning">{form.modelDropNote}</Banner> : null}
          {form.error !== '' ? <Banner variant="danger">{form.error}</Banner> : null}
          {launching ? (
            <HorizontalStack gap="gap-2" align="items-center" role="status" ariaLabel="Starting session">
              <Icon name="loader-circle" spin />
              <Text
                text={
                  tool !== 'claude'
                    ? `Starting ${toolName} in a terminal...`
                    : prefs.hostKind === 'hc'
                      ? 'Starting the terminal and waiting for Claude Code to register: this can take several seconds.'
                      : prefs.hostKind === 'bg'
                        ? 'Starting the background session (claude --bg) and waiting for the supervisor to list it: this can take several seconds.'
                        : 'Starting Claude Code...'
                }
                size="sm"
                tone="muted"
              />
            </HorizontalStack>
          ) : null}
        </VerticalStack>
      </FormScope>
    </AppDialog>
  );
}
