import { ButtonAction, HorizontalStack, UrlParamContext } from '@wadeck-app/dsl-ui';
import { useContext, useState } from 'react';
import type { AgentRow } from '#dsl-components/data/types.js';
import type { GroupsApi } from '#dsl-components/lists/common.js';
import { useSelection } from '#dsl-components/lists/selection.js';
import { openBypassUrl } from '#dsl-components/logic/urls/bypassUrl.js';
import { BatchAct } from './BatchAct.js';
import { BatchMoveDialog } from './BatchMoveDialog.js';
import { BatchPopup } from './BatchPopup.js';
import { BatchRemoveBypassDialog } from '../bypass/BatchRemoveBypassDialog.js';
import { BatchSendDialog } from '../send/BatchSendDialog.js';

export interface BatchBarProps {
  /** The selected sessions that the page still has, in the order of the list. */
  rows: readonly AgentRow[];
  /** Every session of the page: the address of the Add bypass dialog names sessions by the shortest unique id prefix. */
  allRows: readonly AgentRow[];
  /** The custom groups API of the page; the Move button is off where there is none. */
  groups: GroupsApi | undefined;
  onPin: (rows: readonly AgentRow[], pinned: boolean) => void;
  onSeen: (rows: readonly AgentRow[]) => void;
}

/**
 * The floating popup (BatchPopup: bottom centre of the content area, above the A/B dock) that appears while at least one session is selected: how many, and what can be done to all of them.
 * Sending a message, moving and removing bypasses open a dialog (Add bypass too, but its state is in the address: BatchAddBypassUrlDialog, PIN-gated, threat-model T-24) (rendered beside the popup, never inside its toolbar); pinning and marking as seen act at once.
 */
export function BatchBar({ rows, allRows, groups, onPin, onSeen }: BatchBarProps) {
  const selection = useSelection();
  const address = useContext(UrlParamContext);
  const [dialog, setDialog] = useState<'send' | 'move' | 'remove-bypass' | undefined>(undefined);
  if (selection === null || selection.count === 0) {
    return null;
  }
  if (address === null) {
    throw new Error('The Add bypass button keeps the dialog in the address and needs UrlParamContext (the page must be inside the RouterProvider of the shell).');
  }
  const allPinned = rows.length > 0 && rows.every((row) => row.pinned);
  const unseen = rows.filter((row) => row.state === 'done');
  return (
    <>
      <BatchPopup count={selection.count} onClear={selection.clear}>
        <ButtonAction variant="primary" size="sm" icon="message-square-plus" label="Send a message..." onClick={() => setDialog('send')} />
        <HorizontalStack role="group" ariaLabel="More actions" gap="gap-0.5">
          <BatchAct label="Mark as seen" icon="eye" {...(unseen.length > 0 ? { onClick: () => onSeen(unseen) } : { off: 'None of the selected sessions has finished without being seen: there is nothing to mark.' })} />
          <BatchAct
            label={allPinned ? 'Unpin' : 'Pin'}
            icon={allPinned ? 'pin-off' : 'pin'}
            onClick={() => onPin(allPinned ? rows : rows.filter((row) => !row.pinned), !allPinned)}
          />
          <BatchAct label="Move to group" icon="folder-input" {...(groups === undefined ? { off: 'The groups are not available on this page: reload it.' } : { onClick: () => setDialog('move') })} />
          <BatchAct label="Add bypass" icon="shield-plus" onClick={() => openBypassUrl(address, rows, allRows)} />
          <BatchAct label="Remove bypass" icon="shield-minus" onClick={() => setDialog('remove-bypass')} />
        </HorizontalStack>
      </BatchPopup>
      {dialog === 'send' ? <BatchSendDialog rows={rows} onClose={() => setDialog(undefined)} /> : null}
      {dialog === 'remove-bypass' ? <BatchRemoveBypassDialog rows={rows} onClose={() => setDialog(undefined)} /> : null}
      {dialog === 'move' && groups !== undefined ? <BatchMoveDialog rows={rows} groups={groups} onClose={() => setDialog(undefined)} onMoved={selection.clear} /> : null}
    </>
  );
}
