# send

Sending a message and following it to delivery.

- `useSendReply.ts` - `POST /sessions/:id/reply`: the log shows the message at once; a failed send keeps its id.
- `postReply.ts` - the `sendReply` runner of the page.
- `retryPending.ts` - sends a failed or unconfirmed message again as a new message.
- `useSyncDelivery.ts` - makes the local copy in the log follow the real state the server knows.
- `deliveryItems.ts` - how long the status is polled after a send (`FOLLOW_MS`), and when polling is needed.
- `BoltToggle.tsx` - the lightning toggle: send priority, armed for one message.
- `priorityParts.ts` - the priority type and what the toggle receives.
