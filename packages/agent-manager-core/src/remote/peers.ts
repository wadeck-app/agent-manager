import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getErrorMessage } from '../util/errors.js';
import { RemoteError } from './remoteTransport.js';

/** The file that lists the peers to show (names as `machine list` prints them). Nothing is discovered: the list is the user's, and a missing one says so. */
export const REMOTE_PEERS_FILE = 'remote-peers.json';
export const REMOTE_PEERS_EXAMPLE = '{ "peers": ["mac-m2", "thinkcentre"] }';
const MACHINE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const MAX_PEERS = 16;

export interface RemotePeersSetting {
  file: string;
  /** False when the file does not exist: no peer is configured (said in the UI, never an empty list that looks like "no other machine"). */
  exists: boolean;
  peers: string[];
}

/** Reads `<configDir>/remote-peers.json`. An unreadable file, a bad shape, a name that is not a machine name or a repeated name throws (never ignored). */
export async function readRemotePeers(configDir: string): Promise<RemotePeersSetting> {
  const file = join(configDir, REMOTE_PEERS_FILE);
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { file, exists: false, peers: [] };
    }
    throw new RemoteError('invalid-request', `${file} cannot be read (${getErrorMessage(error)})`, 'fix the permissions of the file, or delete it');
  }
  const shape = `write it as ${REMOTE_PEERS_EXAMPLE} (names from: machine list)`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new RemoteError('invalid-request', `${file} is not valid JSON (${getErrorMessage(error)})`, shape);
  }
  const list = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? Reflect.get(parsed, 'peers') : undefined;
  if (!Array.isArray(list) || list.length > MAX_PEERS) {
    throw new RemoteError('invalid-request', `${file} must have a "peers" array of at most ${MAX_PEERS} names`, shape);
  }
  const peers: string[] = [];
  for (const entry of list) {
    if (typeof entry !== 'string' || !MACHINE_NAME.test(entry)) {
      throw new RemoteError('invalid-request', `${file}: ${JSON.stringify(entry)?.slice(0, 40)} is not a machine name (letters, digits, '.', '_' and '-')`, shape);
    }
    if (peers.includes(entry)) {
      throw new RemoteError('invalid-request', `${file}: '${entry}' is listed twice`, shape);
    }
    peers.push(entry);
  }
  return { file, exists: true, peers };
}
