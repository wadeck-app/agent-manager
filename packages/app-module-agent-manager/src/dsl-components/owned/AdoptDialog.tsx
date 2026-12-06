import { Banner, ButtonAction, FieldText } from '@wadeck-app/dsl-ui';
import { useEffect, useRef, useState } from 'react';
import { failureText, requestJson } from '../data/http.js';
import { ADOPT_POLL_MS, adoptViewOf, confirmsStop } from '../logic/adoptExternal.js';
import type { AdoptView } from '../logic/adoptExternal.js';
import { prose } from '../logic/prose.js';
import type { AdoptCheckDto, AdoptReadinessDto, OwnedAdoptCheckResponse, OwnedAdoptKillRequest, OwnedAdoptResponse, OwnedSessionDto } from '../shared.js';
import { AppDialog } from '../ui/AppDialog.js';
import { DialogActions } from '../ui/DialogActions.js';
import { ReasonList } from './ReasonList.js';

export interface AdoptTarget {
  sessionId: string;
  /** What the dialog calls the session. */
  name: string;
  /** The readiness of the list row: a hint, the daemon computes it again at the click. */
  hint?: AdoptReadinessDto;
}

export interface AdoptDialogProps {
  target: AdoptTarget;
  /** The daemon adopted it: the page lists and selects the Web session at once. */
  onAdopted: (session: OwnedSessionDto) => void;
  onClose: () => void;
}

type Look = { kind: 'loading' } | { kind: 'failed'; text: string } | { kind: 'found'; check: AdoptCheckDto };

/**
 * What the daemon finds about the session (GET /owned/:id/adopt-check), asked at once and then every ADOPT_POLL_MS while the answer is "waiting" (the process the
 * user was told to exit) or the look failed. Read-only, so no PIN. A failed look is shown with its fix, never an empty dialog.
 */
function useAdoptLook(sessionId: string): Look {
  const [look, setLook] = useState<Look>({ kind: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async (): Promise<void> => {
      const result = await requestJson<OwnedAdoptCheckResponse>(`/owned/${encodeURIComponent(sessionId)}/adopt-check`, { signal: controller.signal });
      if (controller.signal.aborted) {
        return;
      }
      let next: Look;
      if (!result.ok) {
        next = { kind: 'failed', text: result.text };
      } else if (!result.value.ok) {
        next = { kind: 'failed', text: failureText(result.value, 200) };
      } else {
        next = { kind: 'found', check: result.value.check };
      }
      setLook(next);
      if (next.kind === 'failed' || (next.kind === 'found' && next.check.state === 'other-terminal' && next.check.blocked === undefined)) {
        timer = setTimeout(() => void ask(), ADOPT_POLL_MS);
      }
    };
    void ask();
    return () => {
      controller.abort();
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [sessionId]);
  return look;
}

/**
 * The adoption of an external session as a Web session (research/adopt-external.md). The dialog is hosted by the workspace, not by the header, so it stays open
 * when the session leaves the list (the user exits its process in another terminal and the registry file goes). Free to adopt: one click. Something runs, or the
 * daemon finds more than the page showed: the reasons, and only "Adopt anyway" sends `force`. A process outside herdr-core is ended only by the clearly marked
 * danger action "Stop this process and adopt" (slice B): a typed confirmation, then the daemon proves the identity of the process and ends it; by default the
 * dialog says how to exit it and waits.
 */
export function AdoptDialog({ target, onAdopted, onClose }: AdoptDialogProps) {
  const look = useAdoptLook(target.sessionId);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // The daemon found something the page did not show: its words replace the hint, and the confirm button becomes "Adopt anyway".
  const [serverReasons, setServerReasons] = useState('');
  const [done, setDone] = useState<{ notes: string[]; from: 'hc' | 'other-terminal' | 'bg' | 'ended' } | undefined>(undefined);
  // Slice B: what was typed to confirm the end of the process, and whether the daemon said something runs (then the stop is sent with force after a second confirmation).
  const [typed, setTyped] = useState('');
  const [stopForce, setStopForce] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const send = async (force: boolean, stop?: { confirm: string }): Promise<void> => {
    setSending(true);
    setError('');
    const body: { force: boolean } | OwnedAdoptKillRequest = stop === undefined ? { force } : { confirm: stop.confirm, force };
    const result = await requestJson<OwnedAdoptResponse>(`/owned/${encodeURIComponent(target.sessionId)}/${stop === undefined ? 'adopt' : 'adopt-kill'}`, { method: 'POST', body });
    if (!mounted.current) {
      return;
    }
    setSending(false);
    if (!result.ok) {
      if (!force && (result.code === 'switch-not-ready' || result.code === 'switch-draft')) {
        setServerReasons(result.text);
        if (stop !== undefined) {
          setStopForce(true);
        }
        return;
      }
      setError(result.text);
      return;
    }
    if (!result.value.ok) {
      setError(failureText(result.value, 200));
      return;
    }
    setDone({ notes: result.value.notes, from: result.value.from });
    onAdopted(result.value.session);
  };

  if (done !== undefined) {
    return (
      <AppDialog title="Session adopted" onClose={onClose} size="narrow">
        <div className="flex flex-col gap-4">
          <div data-adopt-done="" className="flex flex-col gap-2 text-sm text-content">
            <p>The session now runs as a Web session: same session id, same conversation. You can answer it in this page.</p>
            {done.from === 'hc' ? <p>Its herdr-core terminal was ended by the adoption.</p> : null}
            {done.from === 'bg' ? <p>The background session was stopped with claude stop.</p> : null}
            {done.from === 'other-terminal' ? <p>The process that ran it in another terminal was ended by pid.</p> : null}
            {done.notes.length > 0 ? <ul className="list-disc pl-5">{done.notes.map((note) => <li key={note}>{prose(note)}</li>)}</ul> : null}
          </div>
          <DialogActions>
            <ButtonAction variant="primary" label="Close" onClick={onClose} autoFocus />
          </DialogActions>
        </div>
      </AppDialog>
    );
  }

  let view: AdoptView | undefined;
  if (look.kind === 'found') {
    view = adoptViewOf(look.check, target.hint);
    if (serverReasons !== '' && view.kind !== 'waiting') {
      view = { ...view, danger: true, confirmLabel: 'Adopt anyway', reasons: [] };
    }
  }
  const stop = view?.stop;
  const stopTyped = stop !== undefined && stop.available && confirmsStop(typed, stop.words);
  const title = view?.title ?? `Adopt ${target.name}`;
  return (
    <AppDialog title={title} onClose={onClose} dismissible={!sending} size="narrow">
      <div className="flex flex-col gap-4" data-adopt-dialog="">
        <div className="flex flex-col gap-2 text-sm text-content">
          {look.kind === 'loading' ? <p role="status">Looking at the session...</p> : null}
          {look.kind === 'failed' ? (
            <p role="alert" className="rounded border border-danger bg-danger-bg px-3 py-2 text-danger-text">
              {look.text} The page asks again every {ADOPT_POLL_MS / 1000} seconds.
            </p>
          ) : null}
          {view?.lines.map((line) => <p key={line}>{prose(line)}</p>)}
          {view?.kind === 'waiting' ? <p role="status" data-adopt-waiting="" className="text-muted">Waiting for the process to exit...</p> : null}
          {view !== undefined && view.reasons.length > 0 && serverReasons === '' ? <ReasonList reasons={view.reasons} /> : null}
          {serverReasons === '' ? null : <p data-adopt-server-reasons="">{prose(serverReasons)}</p>}
          {stop === undefined ? null : (
            <section data-adopt-stop="" aria-label={stop.label} className="mt-2 flex flex-col gap-2 rounded border border-danger px-3 py-3">
              <p className="font-medium text-danger-text">Or end the process from here (danger)</p>
              {stop.lines.map((line) => <p key={line}>{prose(line)}</p>)}
              {stop.available ? (
                <FieldText label={stop.fieldLabel} value={typed} onChange={setTyped} disabled={sending} autoComplete="off" />
              ) : (
                <Banner variant="warning">{`${stop.label} is not offered: ${stop.reason}`}</Banner>
              )}
              {stop.available && stopForce ? <p data-adopt-stop-server-reasons="">The daemon found something running: confirm again to end it anyway.</p> : null}
            </section>
          )}
          {view !== undefined && view.canConfirm ? <p className="text-xs text-muted">agent-manager checks again when you confirm: if the session changed meanwhile, you see the new list instead.</p> : null}
        </div>
        {error === '' ? null : (
          <p role="alert" className="rounded border border-danger bg-danger-bg px-3 py-2 text-sm text-danger-text">
            {error}
          </p>
        )}
        <DialogActions>
          <ButtonAction variant="secondary" label={view?.canConfirm === true ? 'Cancel' : 'Close'} disabled={sending} onClick={onClose} autoFocus />
          {stop === undefined ? null : <ButtonAction variant="danger" label={stopForce ? `${stop.label} anyway` : stop.label} disabled={!stopTyped} loading={sending} onClick={() => void send(stopForce, { confirm: typed.trim() })} />}
          {view === undefined || view.kind === 'refused' ? null : <ButtonAction variant={view.danger ? 'danger' : 'primary'} label={view.confirmLabel} disabled={!view.canConfirm} loading={sending} onClick={() => void send(view.danger)} />}
        </DialogActions>
      </div>
    </AppDialog>
  );
}
