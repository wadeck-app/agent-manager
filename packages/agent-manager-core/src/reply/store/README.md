# store

What the reply side keeps on disk: audit, uploaded images, retention.

- `fsTypes.ts` - `ReplyFs`, the part of `node:fs/promises` the reply side uses, so tests can replace it.
- `audit.ts` - audit records of web replies and their reader.
- `uploads.ts` - image uploads: size cap, extension detection, `saveUpload`.
- `retention.ts` - purge of uploads, audit and history (90 days, 200 MB per category).
- `storage.test.ts` - tests of audit, uploads and retention.
