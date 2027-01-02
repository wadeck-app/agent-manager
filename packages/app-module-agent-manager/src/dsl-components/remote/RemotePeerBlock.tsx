import { useState } from 'react';
import { Banner, ButtonAction, CodeBlock, Collapsible, HorizontalStack, ListRowGroup, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { RemoteAskOk, RemotePeerDto } from '#commons/remote.js';
import { failureText, runAction } from '../data/http.js';
import { useFeedActions } from '../detail/permissions/GuardrailsFeedContext.js';
import { Chip } from '../ui/marks/Chip.js';
import { CHIP_ICON, CHIP_VARIANT, chipText } from './remoteModel.js';
import { RemoteReplyBox } from './RemoteReplyBox.js';
import { RemoteRow } from './RemoteRow.js';

/** What a click of a peer button answered: shown under the peer, never only as a toast. */
type Note = { tone: 'info' | 'danger'; text: string };

/** One machine: name, chip, the Wake and Ask for access buttons (clicks only), the failure with its fix, its agents, the reply box of the selected one and the two commands to do it by hand. */
export function RemotePeerBlock({ peer, ageMs, onChanged }: { peer: RemotePeerDto; ageMs: number | undefined; onChanged: () => void }) {
  const { wakeRemotePeer, askRemoteSet } = useFeedActions();
  const [selected, setSelected] = useState<string | undefined>(undefined);
  const [note, setNote] = useState<Note | undefined>(undefined);
  const [busy, setBusy] = useState<'wake' | 'ask' | undefined>(undefined);
  const row = peer.rows.find((candidate) => candidate.key === selected);

  const click = async (which: 'wake' | 'ask'): Promise<void> => {
    setBusy(which);
    setNote(undefined);
    const result = await runAction<RemoteAskOk | { ok: false }>(() => (which === 'wake' ? wakeRemotePeer({ peer: peer.peer }) : askRemoteSet({ peer: peer.peer })));
    if (result.ok && result.value.ok) {
      setNote({ tone: 'info', text: 'text' in result.value ? result.value.text : 'Done.' });
    } else {
      setNote({ tone: 'danger', text: result.ok ? failureText(result.value, 200) : result.text });
    }
    setBusy(undefined);
    onChanged();
  };

  return (
    <VerticalStack as="section" gap="gap-1" padding="sm" ariaLabel={`Machine ${peer.peer}`} data-remote-peer={peer.peer}>
      <HorizontalStack gap="gap-2" align="items-center" wrap>
        <Text text={peer.peer} weight="semibold" />
        <Chip data-remote-chip={peer.chip.kind} variant={CHIP_VARIANT[peer.chip.kind]} icon={CHIP_ICON[peer.chip.kind]}>
          {chipText(peer, ageMs)}
        </Chip>
        {peer.actions.wake ? <ButtonAction variant="secondary" size="xs" icon="power" label="Wake" tooltip="Wake this machine from sleep; a click only" loading={busy === 'wake'} disabled={busy !== undefined} onClick={() => void click('wake')} /> : null}
        {peer.actions.askForSet ? <ButtonAction variant="primary" size="xs" icon="shield-plus" label="Ask for access" tooltip="Sends a request to that machine: its owner approves it, nothing is granted by this click" loading={busy === 'ask'} disabled={busy !== undefined} onClick={() => void click('ask')} /> : null}
      </HorizontalStack>
      {peer.failure === undefined ? null : (
        <Banner variant={peer.chip.kind === 'error' ? 'danger' : 'warning'}>
          <VerticalStack gap="gap-0">
            <Text text={peer.failure.message} size="sm" />
            <Text text={`Fix: ${peer.failure.hint}`} size="sm" />
          </VerticalStack>
        </Banner>
      )}
      {note === undefined ? null : <Banner variant={note.tone === 'danger' ? 'danger' : 'info'}>{note.text}</Banner>}
      {peer.rows.length === 0 ? (
        <Text text={peer.chip.kind === 'checking' ? 'Asking that machine for its agents...' : peer.chip.kind === 'ok' ? 'No agent on that machine.' : 'No answer yet, so no agent to show.'} tone="muted" size="sm" />
      ) : (
        <ListRowGroup ariaLabel={`Agents of ${peer.peer}`}>
          {peer.rows.map((item) => (
            <RemoteRow key={item.key} row={item} selected={item.key === selected} onSelect={() => setSelected(item.key === selected ? undefined : item.key)} />
          ))}
        </ListRowGroup>
      )}
      {row === undefined ? null : <RemoteReplyBox key={row.key} row={row} onSettled={onChanged} />}
      <Collapsible title="Access request, by hand" bare>
        <VerticalStack gap="gap-1">
          <Text text="Step 1, check the request (nothing is sent):" size="xs" tone="muted" />
          <CodeBlock text={peer.manifestCheckCommand} wrap copyable ariaLabel={`Check the request for ${peer.peer}`} />
          <Text text="Step 2, send it (the Ask for access button does the same):" size="xs" tone="muted" />
          <CodeBlock text={peer.manifestSendCommand} wrap copyable ariaLabel={`Send the request to ${peer.peer}`} />
        </VerticalStack>
      </Collapsible>
    </VerticalStack>
  );
}
