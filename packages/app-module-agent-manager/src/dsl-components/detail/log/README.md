# log

The conversation log of a session: viewer, rows, filters and the right rail.

- `rows/` - transcript entries to row models.
- `frame/` - how a row and a message are drawn.
- `body/` - long text, images, paging.
- `filters/` - hidden families and scrollbar marks.
- `tools/` - tool calls.
- `send/` - sent messages and their delivery.
- `thread/` - threads from a message.
- `subagents/` - sub-agents and background tasks.
- `LogViewer.tsx`, `LogViewerBody.tsx`, `LogRowList.tsx` - the viewer and its rows.
- `useLog.ts`, `logReducer.ts`, `useLogScroll.ts`, `logViewerTypes.ts` - loading, state and scroll.
- `LogSessionContext.ts` - the session of the log.
- `LogBanners.tsx`, `LogScrollNotes.tsx`, `LogErrorBoundary.tsx` - messages around the log.
- `TooltipLines.tsx` - tooltip text on several lines.
