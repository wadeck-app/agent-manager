import { useUrlParam } from '@wadeck-app/dsl-ui';
import { useCallback, useState } from 'react';
import { readChatLayout, saveChatLayout, type ChatLayoutVariant } from '#dsl-components/logic/log/chatLayoutPref.js';
import { readSavedMode, resolveMode, saveMode } from '#dsl-components/logic/forms/mode.js';
import type { NoticeItem } from '#dsl-components/logic/notices.js';
import { readRowLook, rowLookProblemText, saveRowLook } from '#dsl-components/logic/list/rowLook.js';
import { type RowLook } from '#commons/rowLookVars.js';
import { readViewOptions, saveViewOptions, type ViewOptions } from '#dsl-components/logic/list/viewOptions.js';
import type { ModeId } from '#dsl-components/shared.js';

/**
 * What the user chose for this page and the browser keeps: the listing mode, the view options, the look of the rows and the layout of the chat messages. A storage that
 * cannot be read, holds something that is not valid or refuses the save is said in the notices (the choice still applies until a reload), never swallowed.
 */
export function usePagePrefs() {
  // The listing mode: the URL (?mode=) wins, then the saved choice, then Tree; a mode the URL names that does not exist is said, not silently replaced.
  const [modeParam, setModeParam] = useUrlParam('mode');
  const [readMode] = useState(readSavedMode);
  const [savedMode, setSavedMode] = useState(readMode.mode);
  const [modeStorageError, setModeStorageError] = useState(readMode.problem);
  const resolvedMode = resolveMode(modeParam, savedMode);
  // The URL wins when it names a mode (resolveMode), so changing the mode writes BOTH the URL and the saved choice: the one the user just made is the one that shows now and that a bare address opens next time.
  const changeMode = useCallback(
    (next: ModeId) => {
      setModeStorageError(saveMode(next));
      setSavedMode(next);
      setModeParam(next);
    },
    [setModeParam],
  );
  const [options, setOptions] = useState<ViewOptions>(readViewOptions);
  const [optionsSaveError, setOptionsSaveError] = useState('');
  const changeOptions = useCallback((next: ViewOptions) => {
    setOptionsSaveError(saveViewOptions(next) ?? '');
    setOptions(next);
  }, []);
  // The look of the state of the rows (colors, open row, names): what was not valid in the saved text is said on the page (never replaced in silence).
  const [savedRowLook] = useState(readRowLook);
  const [rowLook, setRowLook] = useState<RowLook>(savedRowLook.look);
  const [rowLookError, setRowLookError] = useState(savedRowLook.problems.length === 0 ? '' : rowLookProblemText(savedRowLook.problems));
  const changeRowLook = useCallback((next: RowLook) => {
    setRowLookError(saveRowLook(next) ?? '');
    setRowLook(next);
  }, []);
  // How the messages of the log are drawn (rule, bubbles, Claude.ai, terminal): edited in the list menu and in the log filter popup.
  const [savedChatLayout] = useState(readChatLayout);
  const [chatLayout, setChatLayout] = useState<ChatLayoutVariant>(savedChatLayout.layout);
  const [chatLayoutError, setChatLayoutError] = useState(savedChatLayout.problem);
  const changeChatLayout = useCallback((next: ChatLayoutVariant) => {
    setChatLayoutError(saveChatLayout(next) ?? '');
    setChatLayout(next);
  }, []);

  // The notices of the listing mode come first, the others follow (the page puts its own between them).
  const modeNotices: NoticeItem[] = [
    ...(resolvedMode.note === '' ? [] : [{ key: 'mode', tone: 'warning' as const, summary: 'Unknown mode in the address', details: resolvedMode.note, action: { label: 'Remove it from the address', run: () => setModeParam('') } }]),
    ...(modeStorageError === '' ? [] : [{ key: 'mode-storage', tone: 'warning' as const, summary: 'The listing mode is not kept', details: modeStorageError, onDismiss: () => setModeStorageError('') }]),
  ];
  const otherNotices: NoticeItem[] = [
    ...(optionsSaveError === '' ? [] : [{ key: 'view-options', tone: 'warning' as const, summary: 'The view options were not saved', details: optionsSaveError, onDismiss: () => setOptionsSaveError('') }]),
    ...(rowLookError === '' ? [] : [{ key: 'row-look', tone: 'warning' as const, summary: 'The row look has a problem', details: rowLookError, onDismiss: () => setRowLookError('') }]),
    ...(chatLayoutError === '' ? [] : [{ key: 'chat-layout', tone: 'warning' as const, summary: 'The chat layout has a problem', details: chatLayoutError, onDismiss: () => setChatLayoutError('') }]),
  ];

  return { mode: resolvedMode.mode, changeMode, options, changeOptions, rowLook, changeRowLook, chatLayout, changeChatLayout, modeNotices, otherNotices };
}
