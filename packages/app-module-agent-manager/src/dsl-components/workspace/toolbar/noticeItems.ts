import { workspaceNotices, actionSummary, type NoticeItem } from '#dsl-components/logic/notices.js';

type Texts = Parameters<typeof workspaceNotices>[0];

/** The problems of the page, in the order of the notices button: the mode, the search, the other preferences, the page texts, the last failed action. */
export function noticeItemsOf(input: {
  modeNotices: NoticeItem[];
  otherNotices: NoticeItem[];
  searchNote: string;
  clearSearchNote: () => void;
  actionError: string;
  clearActionError: () => void;
  texts: Texts;
}): NoticeItem[] {
  const { modeNotices, otherNotices, searchNote, clearSearchNote, actionError, clearActionError, texts } = input;
  return [
    ...modeNotices,
    ...(searchNote === '' ? [] : [{ key: 'search', tone: 'warning' as const, summary: 'The search could not open an agent', details: searchNote, onDismiss: clearSearchNote }]),
    ...otherNotices,
    ...workspaceNotices(texts),
    ...(actionError === '' ? [] : [{ key: 'action', tone: 'error' as const, summary: actionSummary(actionError), details: actionError, onDismiss: clearActionError }]),
  ];
}
