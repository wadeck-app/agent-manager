// agent-manager remote manifest -- prints the ONE allow manifest another machine asks this one for (AGENT-87): pipe it to `machine batch-allow <peer> --manifest -`. Prints and sends nothing.
import { buildManifest } from '@wadeck-app/agent-manager-core/remote';
import type { Command, CommandOutput } from '../framework/command.js';

const manifestCommand: Command = {
  name: 'remote manifest',
  summary: 'Print the allow manifest (JSON: sessions list, reply, version) to pipe to `machine batch-allow <peer> --manifest -`; it grants nothing',
  args: [],
  options: {},
  run: (): CommandOutput => {
    const manifest = buildManifest();
    // The text IS the manifest, so that a pipe works with or without --json.
    return { json: manifest, lines: [JSON.stringify(manifest, null, 2)] };
  },
};


export const REMOTE_COMMANDS: Command[] = [manifestCommand];
