# transport

How a message is delivered, and what the composer says about it.

- `TransportPicker.tsx` - the icon-only control that opens every transport the module knows.
- `TransportRow.tsx` - one transport: its name, how it delivers, and its warning.
- `transportText.ts` - the short and full sentences of a transport row.
- `useReplyStatus.ts` - `GET /sessions/:id/reply/status`: once, on refresh, then polled while the status follows.
- `useSettledLife.ts` - true while the transports are probed again after a resume or a stop.
- `TransportPicker.test.tsx` - the selector.
- `transportText.test.ts` - `shortText`.
