#!/usr/bin/env node
import { UpdateManager } from '@wadeck-app/shared-cli';
import { defaultConfigDir } from './shared/configDir.js';
import { CliError, getErrorMessage } from './shared/errors.js';
import { showUpdateNotice } from './notice/noticeGlue.js';
import { PACKAGE_NAME, UPDATER_BUNDLE_NAME, ownBundlePath } from './install/ownBundle.js';
import { run } from './framework/run.js';
import { currentVersion } from './version.js';

/** The whole standard input. A terminal is refused: a command that needs text there must be piped, never wait on a keyboard. */
async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) {
    throw new CliError('nothing is piped on the standard input: pipe the text, e.g.  echo "text" | agent-manager reply --session <id>');
  }
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk as Buffer));
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  // The updater keeps its state, cache and logs in the config folder of the CLI.
  const configDir = defaultConfigDir(process.env);
  const updates = new UpdateManager(PACKAGE_NAME, configDir);
  showUpdateNotice({
    configDir,
    argv,
    manager: updates,
    print: (line) => process.stderr.write(`${line}\n`),
    warn: (message) => process.stderr.write(`${message}\n`),
  });
  process.exitCode = await run(
    argv,
    {
      out: (line) => process.stdout.write(`${line}\n`),
      err: (line) => process.stderr.write(`${line}\n`),
    },
    process.env,
    process.cwd(),
    readStdin,
  );
  // After every command, a detached background run looks for a newer version (never for a development build, and a no-op in a build without updater bundle).
  updates.scheduleBackgroundUpdate(ownBundlePath(), UPDATER_BUNDLE_NAME, currentVersion());
}

// Anything thrown outside run() (update notice, version lookup, background scheduling) must not end as a raw stack trace.
main().catch((error: unknown) => {
  process.stderr.write(`error: unexpected failure outside a command: ${getErrorMessage(error)}\nPlease report it at https://github.com/wadeck-app/agent-manager/issues\n`);
  process.exit(70);
});
