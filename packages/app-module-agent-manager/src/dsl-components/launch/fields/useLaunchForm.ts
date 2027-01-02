import { useContext, useEffect, useId, useRef, useState } from 'react';
import { failureText, runAction } from '#dsl-components/data/http.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import { useFolderCheck, type FolderCheck } from '#dsl-components/data/useFolders.js';
import { useModels } from '#dsl-components/data/useModels.js';
import { cwdProblem, launchBody, nameProblem, readLaunchPrefs, saveLaunchPrefs, selectedTool, type LaunchPrefs, type LaunchToolId } from '#dsl-components/logic/forms/launchForm.js';
import { readLaunchUrl, syncLaunchUrl } from '#dsl-components/logic/urls/launchUrl.js';
import { pendingModelOptions, modelOptionsFor, settleModel } from '#dsl-components/logic/forms/modelChoices.js';
import type { ApiError, OwnedSessionDto, OwnedSessionResponse } from '#dsl-components/shared.js';
import { UrlParamContext } from '@wadeck-app/dsl-ui';

/** The text of a folder check that says no (empty for every other answer). */
function checkProblem(check: FolderCheck, path: string): string {
  return check.status === 'missing' ? `This folder does not exist: ${path}` : check.status === 'not-folder' ? `This path is a file, not a folder: ${path}` : '';
}

interface LaunchFormInput {
  ownedError: ApiError | null;
  onClose: () => void;
  onLaunched: (session: OwnedSessionDto) => void;
}

/**
 * The state of the New session dialog: the remembered preferences, the folder and name (kept in the address too), the model list, the folder check and the launch request.
 * The address wins over what is remembered (readLaunchUrl); a value of the address that cannot be used is said in `urlNotes`, never replaced in silence.
 */
export function useLaunchForm({ ownedError, onClose, onLaunched }: LaunchFormInput) {
  const address = useContext(UrlParamContext);
  if (address === null) {
    throw new Error('The New session dialog keeps its state in the address and needs UrlParamContext (the page must be inside the RouterProvider of the shell).');
  }
  const formId = useId();
  const actions = useFeedActions();
  // The older versions valid for the provider of the daemon (GET /models), or why there are none: the tooltip of the Model field says it.
  const models = useModels();
  // A storage that cannot be read, or a remembered value that is not valid, is said in the banner (the defaults show meanwhile).
  const [initial] = useState(() => {
    const saved = readLaunchPrefs();
    return { saved, url: readLaunchUrl((key) => address.get(key), saved.prefs) };
  });
  const [prefs, setPrefs] = useState<LaunchPrefs>(initial.url.prefs);
  const [cwd, setCwd] = useState(initial.url.cwd);
  const [name, setName] = useState(initial.url.name);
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
      // The stale remembered id is replaced too, so the next dialog does not repeat the notice.
      setPrefsNote((previous) => saveLaunchPrefs(merged) || previous);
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
  // Why Launch is off, in the order the user fixes it (the tooltip of the button, rule 6); '' when only a running launch blocks it (the button shows its loading state).
  const blockedReason = daemonDown
    ? 'The daemon is not running: press Start the daemon above, then Launch is enabled.'
    : cwd.trim() === ''
      ? 'Enter the folder first.'
      : cwdText !== ''
        ? cwdText
        : folderText !== ''
          ? folderText
          : nameText;
  const blocked = blockedReason !== '' || launching;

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
    const result = await runAction<OwnedSessionResponse>(() => actions.launchOwned(launchBody({ ...prefs, cwd, name })));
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

  return {
    formId,
    models,
    modelOptions,
    prefs,
    cwd,
    setCwd,
    name,
    setName,
    urlNotes: initial.url.problems,
    launching,
    error,
    prefsNote,
    modelDropNote,
    daemonDown,
    cwdText,
    nameText,
    folderCheck,
    folderText,
    blocked,
    blockedReason,
    tool: selectedTool(prefs),
    change,
    changeTool,
    launch,
  };
}
