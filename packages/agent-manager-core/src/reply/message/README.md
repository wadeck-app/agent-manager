# message

What a reply is: its text, origin marker, ids, delivery state, and the settings that drive them.

- `compose.ts` - final message text: origin marker, user text, image lines (`MAX_TEXT_CHARS`).
- `replyMarker.ts` - origin marker mode (`none`, `short`, `full`) and its setting.
- `messageIds.ts` - `wireMsgId`: UUID-shaped `msg_id` derived from a message id.
- `deliveryState.ts` - delivery states (`queued`, `sent`, `confirmed`, ...) and their records.
- `config.ts` - delivery settings read from `config.yml` (durations) and the selected transports (`readTransportsConfig`, `setDefaultTransport`, `setSessionTransport`).
- `replyMarker.test.ts` - tests of `replyMarker.ts`.
- `replyMarkerDelivery.test.ts` - tests of marker and delivery state together.
- `transportSwitching.test.ts` - tests of the transports config and the delivery state.
