# bypass

Batch Add bypass and Remove bypass on up to 20 sessions (PIN-gated, threat-model T-24).

- `BatchAddBypassDialog.tsx` - the Add bypass dialog.
- `BatchAddBypassUrlDialog.tsx` - the same dialog, open while the address says so (`?bypass=`), so a reload reopens it.
- `BatchRemoveBypassDialog.tsx` - the Remove bypass dialog.
- `BatchGrantResults.tsx` - the answer of a batch grant.
- `ReadProblems.tsx` - the failed reads of a dialog, in one banner.
- `SessionNames.tsx` - the names of the selected sessions, behind a collapsible.
- `batchBypass.ts` - the texts and grouping of a batch: shared categories, confirm lines, grant and revoke results, read problems.
- `useBatchReads.ts` - the grant reads of the sessions, capped in flight.
- `batchBypass.test.ts` - the model.
- `useBatchReads.test.tsx` - the reads.
- `batchBypassDialogs.test.tsx` - the dialogs.
- `batchAddBypassUrl.test.tsx` - the dialog driven by the address.
