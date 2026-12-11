import { useState } from 'react';
import { failureText, requestJson } from '../data/http.js';
import type { AgentRow } from '../data/types.js';
import type { OwnedForgetResponse, OwnedInterruptResponse, OwnedPermissionModeResponse, OwnedSessionDto, OwnedSessionResponse } from '../shared.js';
import type { OwnedChange } from '../workspace/useOwnedRows.js';
import { useReportOwnedAction } from './OwnedAction.js';

export type OwnedPending = 'stop' | 'resume' | 'forget' | 'yolo';

interface RequestsInput {
  session: AgentRow;
  /** A background session (restarted with claude respawn, not resumed). */
  bg: boolean;
  /** The pid of a claude process of the old daemon that may still run: resuming then needs an acknowledgement. */
  leftover: number | undefined;
  /** Reads the daemon record again after a request. */
  refresh: () => void;
  onChange: (change: OwnedChange) => void;
  onForgotten: () => void;
}

const takeSession = (value: OwnedSessionResponse): OwnedSessionDto | undefined => (value.ok ? value.session : undefined);

/**
 * The requests of the owned bar (Interrupt, Stop, Resume, Forget, permission mode) and what they leave on screen. Every action is one request through the module
 * (CSRF checked); a failure goes where the user looks: the dialog when one is open, else under the buttons.
 */
export function useOwnedRequests({ session, bg, leftover, refresh, onChange, onForgotten }: RequestsInput) {
  const [busy, setBusy] = useState(false);
  // Which button started the running request: that one shows the spinner (the others are only off).
  const [working, setWorking] = useState<'interrupt' | 'resume' | 'stop' | undefined>(undefined);
  // The composer says which action runs and pauses Send until it ends (success or failure).
  useReportOwnedAction('bar', working);
  const [pending, setPending] = useState<OwnedPending | undefined>(undefined);
  const [dialogError, setDialogError] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const id = encodeURIComponent(session.sessionId);

  const closeDialog = (): void => {
    setPending(undefined);
    setDialogError('');
  };

  // The dsl-ui dialog reports every way of saying no (Cancel, Escape, the backdrop) as open = false, never while busy.
  const closeOnNo = (open: boolean): void => {
    if (!open) {
      closeDialog();
    }
  };

  /** Runs one request; a failure goes where the user looks (the dialog when one is open, else under the buttons). */
  const run = async <T,>(work: () => Promise<{ ok: true; value: T } | { ok: false; text: string }>, accept: (value: T) => string | undefined): Promise<boolean> => {
    setBusy(true);
    setError('');
    setNote('');
    setDialogError('');
    const result = await work();
    setBusy(false);
    setWorking(undefined);
    if (!result.ok) {
      (pending === undefined ? setError : setDialogError)(result.text);
      return false;
    }
    const failure = accept(result.value);
    if (failure !== undefined) {
      (pending === undefined ? setError : setDialogError)(failure);
      return false;
    }
    return true;
  };

  const interrupt = async (): Promise<void> => {
    setWorking('interrupt');
    const done = await run(
      () => requestJson<OwnedInterruptResponse>(`/owned/${id}/interrupt`, { method: 'POST' }),
      (value) => (value.ok ? undefined : failureText(value, 200)),
    );
    if (done) {
      setNote('The running turn was interrupted.');
      refresh();
    }
  };

  const stop = async (): Promise<void> => {
    setWorking('stop');
    let stopped: OwnedSessionDto | undefined;
    const done = await run(
      () => requestJson<OwnedSessionResponse>(`/owned/${id}/stop`, { method: 'POST' }),
      (value) => {
        stopped = takeSession(value);
        return stopped === undefined ? failureText(value, 200) : undefined;
      },
    );
    if (done && stopped !== undefined) {
      closeDialog();
      onChange({ kind: 'updated', session: stopped });
      refresh();
      setNote('The session was stopped.');
    }
  };

  const resume = async (): Promise<void> => {
    setWorking('resume');
    let resumed: OwnedSessionDto | undefined;
    const done = await run(
      () => requestJson<OwnedSessionResponse>(`/owned/${id}/resume`, { method: 'POST', ...(leftover === undefined ? {} : { body: { acknowledgeLeftover: true } }) }),
      (value) => {
        resumed = takeSession(value);
        return resumed === undefined ? failureText(value, 200) : undefined;
      },
    );
    if (done && resumed !== undefined) {
      closeDialog();
      onChange({ kind: 'updated', session: resumed });
      refresh();
      setNote(bg ? 'The session was restarted with claude respawn: its conversation comes back.' : 'The session was resumed. Send your message again if the lost turn still matters.');
    }
  };

  const forget = async (): Promise<void> => {
    const done = await run(
      () => requestJson<OwnedForgetResponse>(`/owned/${id}/forget`, { method: 'POST' }),
      (value) => (value.ok ? undefined : failureText(value, 200)),
    );
    if (done) {
      closeDialog();
      onChange({ kind: 'forgotten', id: session.sessionId });
      onForgotten();
    }
  };

  const setMode = async (mode: string): Promise<void> => {
    const done = await run(
      () => requestJson<OwnedPermissionModeResponse>(`/owned/${id}/permission-mode`, { method: 'POST', body: { mode } }),
      (value) => (value.ok ? undefined : failureText(value, 200)),
    );
    if (done) {
      closeDialog();
      setNote(`The permission mode is now ${mode}.`);
      refresh();
    }
  };

  return { busy, working, pending, setPending, dialogError, error, setError, note, setNote, closeOnNo, interrupt, stop, resume, forget, setMode };
}
