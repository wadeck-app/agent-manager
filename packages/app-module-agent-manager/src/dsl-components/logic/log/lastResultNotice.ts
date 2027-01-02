import type { OwnedSessionDto } from '#dsl-components/shared.js';
import type { NoticeItem } from '../notices.js';

/**
 * The notice of a turn that ended in an error (the daemon's `lastResult.isError`), undefined when the last result is not an error. The text is the daemon's, shown
 * as it is: no error shape is guessed. The only hint is grounded in that text: when it names the model the session was launched with, it says to choose another.
 */
export function lastResultNotice(dto: Pick<OwnedSessionDto, 'lastResult' | 'model'>): NoticeItem | undefined {
  const result = dto.lastResult;
  if (result === undefined || !result.isError) {
    return undefined;
  }
  const text = result.text === undefined || result.text.trim() === '' ? `The daemon kept no error text (result ${result.subtype}). Read the transcript, or the stderr of the session.` : result.text;
  const namesModel = dto.model !== undefined && dto.model !== '' && result.text !== undefined && result.text.toLowerCase().includes(dto.model.toLowerCase());
  const hint = namesModel ? ` The session was launched with ${dto.model}: choose another model in a new session.` : '';
  return { key: 'last-result', tone: 'error', summary: 'The last turn ended in an error', details: `${text}${hint === '' || /[.!?]$/.test(text.trimEnd()) ? '' : '.'}${hint}` };
}
