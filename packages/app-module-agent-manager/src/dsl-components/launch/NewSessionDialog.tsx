import { Globe, LoaderCircle, Rocket, ServerCog, SquareTerminal } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { failureText, requestJson } from '../data/http.js';
import { useFolderCheck, type FolderCheck } from '../data/useFolders.js';
import {
  CODEX_SANDBOX_OPTIONS,
  HOST_CHOICES,
  TOOL_CHOICES,
  TOOL_GUARDRAILS_NOTE,
  selectedTool,
  type LaunchToolId,
  PERMISSION_MODE_OPTIONS,
  choiceHint,
  isRiskyMode,
  cwdProblem,
  launchBody,
  nameProblem,
  readLaunchPrefs,
  saveLaunchPrefs,
  type LaunchPrefs,
} from '../logic/launchForm.js';
import { useModels } from '../data/useModels.js';
import { joinHint, modelNote, modelOptionsFor, pendingModelOptions, settleModel } from '../logic/modelChoices.js';
import { readLaunchUrl, syncLaunchUrl } from '../logic/launchUrl.js';
import type { ApiError, OwnedHostKind, OwnedSessionDto, OwnedSessionResponse } from '../shared.js';
import { Banner, ButtonAction, FieldSelect, FieldText, FieldWrapper, Tooltip, UrlParamContext } from '@wadeck-app/dsl-ui';
import { DialogActions } from '../ui/DialogActions.js';
import { AppDialog } from '../ui/AppDialog.js';
import { StyledRadio } from '../ui/StyledRadio.js';
import { TIP_FILL } from '../ui/tipWrap.js';
import { DaemonNotRunning } from './DaemonNotRunning.js';
import { YoloWarning } from './YoloWarning.js';
import { FolderPicker } from '../folders/FolderPicker.js';

const HOST_ICON: Record<OwnedHostKind, typeof Globe> = { 'stream-json': Globe, hc: SquareTerminal, bg: ServerCog };

/** The text of a folder check that says no (empty for every other answer). */
function checkProblem(check: FolderCheck, path: string): string {
  return check.status === 'missing' ? `This folder does not exist: ${path}` : check.status === 'not-folder' ? `This path is a file, not a folder: ${path}` : '';
}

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
 * model and mode are remembered (localStorage `agent-manager.launch.v1`); the folder and name are not. The whole state also lives in the address (logic/launchUrl.ts:
 * `new`, `host`, `folder`, `model`, `perm`, `name`): a reload or a pasted link reopens the dialog with the same values, and a value of the address wins over the remembered
 * one (an unusable value is said at the top of the form). The folder is checked in the background (GET /folders/check): a path that does not exist, or that is a file,
 * is said under the field and keeps Launch disabled. A daemon that is not running is said with its fix and Launch stays disabled; any other problem with the daemon is
 * shown as the server wrote it. A refused launch is written in the dialog with its hint.
 */
export function NewSessionDialog({ ownedError, ownedErrorText, onClose, onLaunched }: NewSessionDialogProps) {
  const address = useContext(UrlParamContext);
  if (address === null) {
    throw new Error('The New session dialog keeps its state in the address and needs UrlParamContext (the page must be inside the RouterProvider of the shell).');
  }
  // The older versions valid for the provider of the daemon (GET /models), or why there are none: the tooltip of the Model field says it.
  const models = useModels();
  // A storage that cannot be read, or a remembered value that is not valid, is said in the banner below (the defaults show meanwhile). The address wins over what is remembered
  // (readLaunchUrl); a value of the address that cannot be used is said in `urlNotes`, never replaced in silence.
  const [initial] = useState(() => {
    const saved = readLaunchPrefs();
    return { saved, url: readLaunchUrl((key) => address.get(key), saved.prefs) };
  });
  const [prefs, setPrefs] = useState<LaunchPrefs>(initial.url.prefs);
  const [cwd, setCwd] = useState(initial.url.cwd);
  const [name, setName] = useState(initial.url.name);
  const urlNotes = initial.url.problems;
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState('');
  const [prefsNote, setPrefsNote] = useState(initial.saved.problem);
  // A remembered or addressed older model id is kept as pending until GET /models answers (#200), then kept or dropped WITH this sentence (never silently).
  const [modelDropNote, setModelDropNote] = useState('');
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  useEffect(() => {
    const current = prefsRef.current;
    if (selectedTool(current) !== 'claude') {
      return;
    }
    const settled = settleModel(current.model, models);
    if (settled.model !== current.model) {
      const merged = { ...current, model: settled.model };
      setPrefs(merged);
      setModelDropNote(settled.note);
      // The stale remembered id is replaced too, so the next dialog does not repeat the notice. Saved here, not inside a state updater (an updater runs when React renders, not now).
      const problem = saveLaunchPrefs(merged);
      if (problem !== '') {
        setPrefsNote(problem);
      }
    }
  }, [models]);
  const modelOptions = models.status === 'loading' ? pendingModelOptions(prefs.model, models) : modelOptionsFor(models);

  // The address follows the dialog. The service of the host is a new object with every address, so it is read through a ref and the effect runs on the state only.
  const addressRef = useRef(address);
  addressRef.current = address;
  useEffect(() => {
    syncLaunchUrl(addressRef.current, { prefs, cwd, name });
  }, [prefs, cwd, name]);

  const daemonDown = ownedError?.code === 'daemon-not-running';
  const cwdText = cwdProblem(cwd);
  const nameText = nameProblem(name, prefs.hostKind);
  // Is there a folder at that path? Asked only for a path the form accepts. A check that says no blocks the launch; one that could not run does not (the daemon checks too).
  const folderCheck = useFolderCheck(cwd.trim() === '' || cwdText !== '' ? undefined : cwd.trim());
  const folderText = checkProblem(folderCheck, cwd.trim());
  const blocked = daemonDown || cwd.trim() === '' || cwdText !== '' || folderText !== '' || nameText !== '' || launching;

  const tool = selectedTool(prefs);
  const toolName = TOOL_CHOICES.find((choice) => choice.id === tool)?.label ?? 'Claude Code';

  const change = (next: Partial<LaunchPrefs>): void => {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    setPrefsNote(saveLaunchPrefs(merged));
  };

  // Another tool starts with its own empty model and mode (the Claude lists do not apply to it); Claude Code is the absence of the field.
  const changeTool = (next: LaunchToolId): void => {
    const { tool: previous, ...rest } = prefs;
    void previous;
    const merged: LaunchPrefs = { ...rest, ...(next === 'claude' ? {} : { tool: next }), model: '', permissionMode: '' };
    setPrefs(merged);
    setPrefsNote(saveLaunchPrefs(merged));
  };

  const launch = async (): Promise<void> => {
    if (blocked) {
      return;
    }
    setLaunching(true);
    setError('');
    const result = await requestJson<OwnedSessionResponse>('/owned/launch', { method: 'POST', body: launchBody({ ...prefs, cwd, name }) });
    setLaunching(false);
    if (!result.ok) {
      setError(result.text);
      return;
    }
    if (!result.value.ok) {
      setError(failureText(result.value, 200));
      return;
    }
    onLaunched(result.value.session);
    onClose();
  };

  return (
    <AppDialog title="New session" onClose={onClose} dismissible={!launching}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void launch();
        }}
      >
        {daemonDown ? <DaemonNotRunning /> : ownedError !== null ? <Banner variant="danger">{ownedErrorText !== '' ? ownedErrorText : `${ownedError.message}. ${ownedError.hint}`}</Banner> : null}
        {urlNotes.map((note) => (
          <Banner key={note} variant="warning">
            {note}
          </Banner>
        ))}

        <FieldWrapper label="Folder" error={cwdText !== '' ? cwdText : folderText} description="The absolute path of the project folder: type it, or choose it below. It must exist, and Claude Code asks for its trust the first time.">
          {(control) => (
          <FolderPicker
            inputId={control.id}
            value={cwd}
            onChange={setCwd}
            onPick={(pick) => setCwd(pick.path)}
            disabled={launching}
            invalid={cwdText !== '' || folderText !== ''}
            // violations-suppress: shared/no-out-of-repo-path an example of the path the user types, not a path the code reads
            placeholder="C:\Projects\shop"
          />
          )}
        </FieldWrapper>
        {folderCheck.status === 'failed' ? <Banner variant="warning">The folder could not be checked: {folderCheck.text} Launch is still possible: the daemon checks the folder too.</Banner> : null}

        <fieldset className="flex flex-col gap-2" disabled={launching}>
          <legend className="mb-1 text-sm font-medium text-content">How it runs</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {HOST_CHOICES.map((choice) => {
              const Icon = HOST_ICON[choice.id];
              const selected = prefs.hostKind === choice.id;
              return (
                // The description is the tooltip (hover or keyboard focus on the radio): no text under the title.
                <Tooltip key={choice.id} className={TIP_FILL} content={choice.description}>
                  <label
                    data-tip-fill=""
                    className={`flex w-full cursor-pointer items-center gap-2 rounded border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${selected ? 'border-primary bg-primary-light' : 'border-border hover:bg-muted-bg'}`}
                  >
                    <StyledRadio name="host" value={choice.id} checked={selected} onChange={() => change({ hostKind: choice.id })} className="shrink-0" />
                    <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-content">
                      <Icon aria-hidden="true" className="h-am-icon-sm w-am-icon-sm shrink-0" />
                      {choice.label}
                    </span>
                  </label>
                </Tooltip>
              );
            })}
          </div>
        </fieldset>

        {prefs.hostKind === 'hc' ? (
          <Tooltip className={TIP_FILL} content={TOOL_CHOICES.find((choice) => choice.id === tool)?.description ?? ''}>
            <span data-tip-fill="" data-launch-tool="" className="block w-full">
              <FieldSelect label="Tool" value={tool} onChange={(next) => changeTool(next as LaunchToolId)} options={TOOL_CHOICES.map((choice) => ({ value: choice.id, label: choice.label }))} disabled={launching} />
            </span>
          </Tooltip>
        ) : null}
        {tool !== 'claude' ? (
          <Banner variant="warning">
            {toolName}: {TOOL_GUARDRAILS_NOTE} It writes its session only when you send its first message, so the row says "waiting for the first message" until then.
          </Banner>
        ) : null}

        <div className="grid items-start gap-3 sm:grid-cols-2">
          {tool !== 'claude' ? (
            <FieldText label="Model (optional)" value={prefs.model} onChange={(next) => change({ model: next })} disabled={launching} autoComplete="off" description={tool === 'opencode' ? 'provider/model, e.g. anthropic/claude-sonnet-5-5 (opencode models lists them). Empty: OpenCode decides.' : 'A Codex model name, e.g. gpt-5.1. Empty: Codex decides.'} />
          ) : null}
          {tool === 'codex' ? (
            <FieldSelect label="Sandbox" value={prefs.permissionMode} onChange={(next) => change({ permissionMode: next })} options={[...CODEX_SANDBOX_OPTIONS]} disabled={launching} />
          ) : null}
          {tool === 'claude' ? (
          <>
          {/* The hint of the selected model (alias or exact version) is the tooltip of the field, not text under it. */}
          <Tooltip className={TIP_FILL} content={joinHint(choiceHint(modelOptions, prefs.model), modelNote(models))}>
            <span data-tip-fill="" className="block w-full">
              <FieldSelect label="Model" value={prefs.model} onChange={(next) => change({ model: next })} options={[...modelOptions]} disabled={launching} />
            </span>
          </Tooltip>
          {/* The explanation of the mode is the tooltip of the field, not a hint line above the select (it pushed the select down, out of line with Model). */}
          <Tooltip className={TIP_FILL} content={prefs.hostKind === 'hc' ? 'Applied when Claude Code starts in the terminal.' : prefs.hostKind === 'bg' ? 'Applied at start; a background session cannot change it remotely.' : 'You can change it later from the session header.'}>
            <span data-tip-fill="" className="block w-full">
              <FieldSelect label="Permission mode" value={prefs.permissionMode} onChange={(next) => change({ permissionMode: next })} options={[...PERMISSION_MODE_OPTIONS]} disabled={launching} />
            </span>
          </Tooltip>
          </>
          ) : null}
        </div>

        {tool === 'claude' && isRiskyMode(prefs.permissionMode) ? <YoloWarning /> : null}

        <FieldText label="Name (optional)" value={name} onChange={setName} disabled={launching} autoComplete="off" error={nameText} description={'Shown in the list instead of the folder name.'} />

        {prefs.hostKind === 'bg' ? (
          <p data-bg-trust-note="" className="text-xs text-muted">
            The folder must already be trusted by Claude Code: claude --bg refuses an untrusted folder. If it does, the error here says how to trust it (run claude once in that folder).
          </p>
        ) : null}
        {prefsNote !== '' ? <Banner variant="warning">{prefsNote}</Banner> : null}
        {modelDropNote !== '' ? <Banner variant="warning">{modelDropNote}</Banner> : null}
        {error !== '' ? <Banner variant="danger">{error}</Banner> : null}
        {launching ? (
          <p role="status" className="flex items-center gap-2 text-sm text-muted">
            <LoaderCircle aria-hidden="true" className="h-am-icon-sm w-am-icon-sm animate-spin motion-reduce:animate-none" />
            {tool !== 'claude'
              ? `Starting ${toolName} in a terminal...`
              : prefs.hostKind === 'hc'
              ? 'Starting the terminal and waiting for Claude Code to register: this can take several seconds.'
              : prefs.hostKind === 'bg'
                ? 'Starting the background session (claude --bg) and waiting for the supervisor to list it: this can take several seconds.'
                : 'Starting Claude Code...'}
          </p>
        ) : null}

        <DialogActions>
          <ButtonAction variant="secondary" label="Cancel" onClick={onClose} disabled={launching} />
          <ButtonAction variant="primary" type="submit" icon={<Rocket aria-hidden="true" className="h-4 w-4" />} label="Launch" loading={launching} disabled={blocked} />
        </DialogActions>
      </form>
    </AppDialog>
  );
}
