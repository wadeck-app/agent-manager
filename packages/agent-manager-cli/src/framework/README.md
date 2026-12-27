# framework

Command-line plumbing shared by every command: argument parsing, command contract, dispatch, help, exit codes, and the run loop. No product logic.

- `args.ts` - argv parser (`parseArgs`, `Options`, `OptionSpecs`).
- `command.ts` - `Command`, `Context`, `Io` contracts.
- `dispatch.ts` - splits argv into group and command (`splitCommand`).
- `help.ts` - top, group and command help text.
- `options.ts` - global options and per-command option lookup.
- `run.ts` - `run`: parse, dispatch, execute, map errors to exit codes.
- `exitCodes.ts` - `EXIT` codes and per-command exit code docs.
- `invocationLog.ts` - per-invocation log file.
- `*.test.ts` - tests of the file with the same name (`run.test.ts` covers the whole run loop).
