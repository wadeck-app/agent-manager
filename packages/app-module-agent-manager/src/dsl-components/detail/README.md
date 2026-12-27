# detail

The detail pane of the open session: header, log, permission cards and reply box.

- `header/` - the header of the pane.
- `log/` - the transcript log and the sub-agent panel.
- `composer/` - the reply box.
- `status/` - the one-line status of the header.
- `permissions/` - the Permissions panel and the feed context.
- `myMessages/` - the marks of the user's messages over the log scrollbar.
- `AgentDetail.tsx` - what the pane shows under the header: log, permission cards, reply box.
- `CardsDock.tsx` - the permission cards between the log and the reply box.
- `deps.ts` - re-export of what the folders of the pane take from the rest of the UI.
- `pending.ts` - the sent messages not yet echoed, and the dismissed ones kept in sessionStorage.
- `pendingStorage.test.ts` - the dismissed pending messages.
- `railRequest.ts` - the header asks the panel beside the log to show a tab (an event, not a state).
