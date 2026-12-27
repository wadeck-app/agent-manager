# permission

The permission requests of a session, answered from the page.

- `PermissionCard.tsx` - the card of a request of an owned session.
- `HcPermissionCard.tsx` - the card of a prompt open in a herdr-core terminal.
- `HcPermissionPrompt.tsx` - the terminal's dialog: what it asks, the command, the two buttons.
- `PermissionRequest.tsx` - one request: the tool input and the Allow / Deny buttons with the optional reason.
- `PermissionInput.tsx` - the tool input, a short preview with an expand.
- `permissionBlocks.ts` - the blocks of the tool input the decision is made on.
- `AskQuestions.tsx` - the questions tool: what this page cannot answer.
- `usePermissions.ts` - the poll of the requests of a session.
- `useHcPermission.ts` - the poll of a terminal prompt.
- `PermissionCard.test.tsx` - the card.
- `HcPermissionCard.test.tsx` - when the terminal card shows.
- `AskQuestions.test.tsx` - the questions form.
- `permissionCompact.test.tsx` - the input preview.
- `decisionFeedback.test.tsx` - the busy buttons after a click.
