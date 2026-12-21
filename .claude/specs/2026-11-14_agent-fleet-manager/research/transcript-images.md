# Images in user messages of the transcript

Measured 2026-12-21 on the local `~/.claude/projects` (7420 transcript files, Claude Code writer of 2026-12). Task AGENT-62.

## Where the bytes are

| Fact | Measured |
|---|---|
| User lines with an `image` block | 183 |
| ... with `source.type: "base64"` and `source.data` | 183 of 183 (no `url` source seen) |
| ... queued (`promptSource: "queued"`) | 18, same shape as the others |
| ... from another session (`origin.kind: "peer"`) | 0 (none to measure; the entry shape is the same, so the same code path serves them) |

The image is INLINE in the transcript line: `message.content = [{type:"text", text:"[Image #1] ..."}, {type:"image", source:{type:"base64", media_type:"image/png", data:"<base64>"}}]`. Line keys also hold `imagePasteIds`. Order of blocks: text first, images after (the text carries the `[Image #N]` placeholders, N is the paste number, not the position).

Sizes seen: 17 to 62 KB of base64 per image. The reader skips a line over 1 MiB (`DEFAULT_MAX_LINE_BYTES`, shown as an oversize entry), so a message with an image over about 780 KB decoded never reaches the log as a prompt with images.

## The path text (not the source of bytes)

Claude Code adds a SEPARATE user line right after the image line (`isMeta: true`, `parentUuid` = the image line `uuid`) with one text block per image: `[Image: source: C:\Users\<user>\AppData\Local\Temp\claude\<16 hex>\<session id>\images\1.png]` or (older) `C:\Users\<user>\.claude\image-cache\<session id>\1.png`.

| Fact | Measured |
|---|---|
| Image lines followed by that meta line | 28 of 183 (25 with 1 image, 3 with 2 images, one source block per image) |
| Image lines with no such line (next line is something else) | 155 of 183 |

So the path is NOT always recorded. The disk copy is unreliable too: `%TEMP%\claude\*\*\images` has 53 folders and 50 files in total on this machine (the folders outlive their files; `~/.claude/image-cache` does not exist). A file route would therefore fail often, and it is the dangerous option (a path from a transcript is text anyone who writes into a session can forge).

## Decision

- Bytes come from the transcript line only. No route reads a path from disk, no path is ever opened.
- New read route `GET /sessions/:sessionId/log/image?offset=<line offset>&index=<n>`: reads ONE line at `offset` (same reader as `log/entry`), takes the `index`-th top-level `image` block of that user line, checks type, size and magic bytes, answers JSON `{ image: { mediaType, bytes, dataBase64, sourcePath? } }`. The page draws it on a canvas (an `<img>` with a `data:` URL is blocked by the page CSP, see `Thumb.tsx`; a binary route cannot be mocked by the Scenarios feature).
- `sourcePath` is read from the line that follows (only when it is a `isMeta` user line whose `parentUuid` is the image line `uuid`; the n-th `[Image: source: ...]` block is taken as the n-th image). It is DISPLAY TEXT (cut at 300 characters, control characters removed), used in an error or a tooltip, never opened. Unknown path: the message says so.
- Failure codes, each with a reason and a fix: `image-not-found` (404: offset is not a line start, no such image on the line: the transcript changed), `image-no-data` (the block has no inline data, e.g. a url source), `image-type-unsupported` (415, not png/jpeg/gif/webp), `image-corrupt` (422, bytes do not match the declared type), `image-too-large` (413, over 8 MiB decoded), `entry-too-large` (line over 1 MiB), `transcript-unreadable`.
- Security: threat-model T-36. No PIN (same data as `log/entry`, T-25).

## Not measured

- Images in `tool_result` blocks (`resultImages`): not shown by this change.
- A real peer message carrying an image.
- Behaviour in the real shell: the dev shell serves the installed build, so only jsdom tests and the scenario `log-images` cover the page.
