# daemon

The daemon commands: `start [--detach]`, `stop`, `status`.

- `daemon.ts` - the three commands; `REPLACES_PID_ENV` for a daemon that restarts itself.
- `daemon.test.ts` - the commands against isolated daemons.
- `daemon.selfRestart.test.ts` - the self-restart part of `daemon.test.ts`.
