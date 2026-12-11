# Queued messages of a Claude Code session (2026-12-11)

Question (user): show a message typed while the agent is busy as a waiting message, then sent; show the queue; flush it (one message or all).

## Transcript (seen on this machine)

| Line | Meaning |
|---|---|
| `enqueue` + `content` | text typed (or a notification, or a cross-session message) while the agent is busy |
| `dequeue` (no content) | the queue head becomes a turn: FIFO, no id |
| `remove` + `reason: absorbed_mid_turn` + `content` | the running turn read the queued text |

Pairing used by the module: `dequeue` closes the oldest enqueue; `remove` closes the oldest enqueue with the same text. A line whose enqueue is outside the loaded list stays visible.

## Flush (docs: code.claude.com interactive-mode, "Queue messages while Claude works")

| Action | Where | Source |
|---|---|---|
| Up arrow from the first input line takes the queued messages back into the input box | terminal UI only | documented |
| Ctrl+Enter or Ctrl+X Ctrl+S sends the queue now | terminal UI only | documented |
| Esc interrupts the turn, the queue is sent right away | terminal UI only | documented |
| Cancel one queued message, list or flush from outside (stream-json control request, hook, command, flag) | none found | NOT documented |

Consequence: no per-message flush exists from the module. A "take back all" for a terminal session (hc host) would be the Up key through `hc keys`: untested, it edits the user's input box.
