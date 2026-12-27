import type { AttachedImage } from '../images/types.js';

/** What the user was writing to one session. Text survives a reload (sessionStorage); images stay in memory (too big for storage). */
export interface Draft {
  text: string;
  images: AttachedImage[];
}

const KEY = (sessionId: string): string => `agent-manager.draft.${sessionId.toLowerCase()}`;
const memory = new Map<string, Draft>();
let warned = false;

function warnOnce(error: unknown): void {
  if (!warned) {
    warned = true;
    console.warn(`[agent-manager] the draft could not be kept in sessionStorage, it only survives while this page stays open: ${String(error)}`);
  }
}

export function getDraft(sessionId: string): Draft {
  const id = sessionId.toLowerCase();
  const kept = memory.get(id);
  if (kept !== undefined) {
    return kept;
  }
  let text = '';
  try {
    text = sessionStorage.getItem(KEY(id)) ?? '';
  } catch (error) {
    warnOnce(error);
  }
  return { text, images: [] };
}

export function setDraft(sessionId: string, draft: Draft): void {
  const id = sessionId.toLowerCase();
  if (draft.text === '' && draft.images.length === 0) {
    memory.delete(id);
  } else {
    memory.set(id, draft);
  }
  try {
    if (draft.text === '') {
      sessionStorage.removeItem(KEY(id));
    } else {
      sessionStorage.setItem(KEY(id), draft.text);
    }
  } catch (error) {
    warnOnce(error);
  }
}

/** A send whose answer is not known (in flight, or answered with an error): its id must survive a reload so that sending the same text again is idempotent. */
export interface InFlight {
  messageId: string;
  text: string;
  priority: 'next' | 'now';
}

const FLIGHT_KEY = (sessionId: string): string => `agent-manager.inflight.${sessionId.toLowerCase()}`;

/** Never throws: a record that cannot be read is said on the console and ignored (the next send then gets a new id). */
export function getInFlight(sessionId: string): InFlight | undefined {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(FLIGHT_KEY(sessionId));
  } catch (error) {
    warnOnce(error);
    return undefined;
  }
  if (raw === null) {
    return undefined;
  }
  try {
    const value = JSON.parse(raw) as Partial<InFlight> | null;
    if (value !== null && typeof value.messageId === 'string' && typeof value.text === 'string' && (value.priority === 'next' || value.priority === 'now')) {
      return { messageId: value.messageId, text: value.text, priority: value.priority };
    }
    throw new Error('unexpected shape');
  } catch (error) {
    console.warn(`[agent-manager] the in-flight send record of this session is unreadable, a retry of the last send may be delivered twice: ${String(error)}`);
    return undefined;
  }
}

export function setInFlight(sessionId: string, flight: InFlight): void {
  try {
    sessionStorage.setItem(FLIGHT_KEY(sessionId), JSON.stringify(flight));
  } catch (error) {
    warnOnce(error);
  }
}

export function clearInFlight(sessionId: string): void {
  try {
    sessionStorage.removeItem(FLIGHT_KEY(sessionId));
  } catch (error) {
    warnOnce(error);
  }
}

/** Test helper: forget the in-memory drafts. */
export function resetDrafts(): void {
  memory.clear();
}
