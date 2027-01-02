# send

Messages you sent: pending, delivery state, queue.

- `pendingModel.tsx`, `placePending.ts`, `reconcile.ts` - what a pending message shows, where, and when the transcript replaces it.
- `SendStatus.ts`, `deliveryState.ts` - the delivery state and its words.
- `SendMeta.tsx`, `SendStateLabel.tsx`, `PriorityWord.tsx` - its marks on the message.
- `PendingActions.tsx` - send again or remove a failed message.
- `queueRows.ts`, `webQueue.ts` - queue lines of the transcript.
