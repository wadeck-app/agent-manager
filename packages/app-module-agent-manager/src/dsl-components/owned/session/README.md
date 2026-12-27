# session

The reads and requests of one owned session.

- `useOwnedSession.ts` - the `owned` page source for one session.
- `useOwnedRequests.ts` - the requests of the bar (Interrupt, Stop, Resume, Forget, mode) and what they leave on screen.
- `OwnedAction.tsx` - the action of the header that is running; the composer pauses Send.
- `useOwnedSession.test.tsx` - the hook.
- `ownedActionFlight.test.tsx` - the composer while the header runs an action.
