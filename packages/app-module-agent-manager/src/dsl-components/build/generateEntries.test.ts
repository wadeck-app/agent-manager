// @vitest-environment node
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateEntries, relocateImports } from './generate-entries.js';
import { LIB_ENTRIES } from './paths.js';

describe('generated entries', () => {
  const generated = generateEntries();

  it('registers AgentWorkspace with its props (the rows come from the page source) and imports the component from the folder next to it', () => {
    expect(generated).toContain('AgentWorkspaceEntry');
    expect(generated).toContain('"addBatchBypass","addBypass","adoptKillOwned","adoptOwned","askRemoteSet","backgroundTasks","checkFolder","createGroup","customGroups","daemonStaleText","decideHcPermission","decideOwnedPermission","deleteGroup","forgetOwned","forkOwned","grants","guardrails","guardrailsErrorText","hiddenDead","interruptOwned","launchOwned","listFolders","locateCall","markSession","models","moveToGroup","onRefresh","owned","ownedDownText","ownedError","ownedErrorText","ownedStateErrorText","readAdoptCheck","readFolderRecent","readFolderRoots","readGrants","readHcPermission","readLog","readLogAfter","readLogBefore","readLogEntry","readLogEntryResult","readLogImage","readOlderSessions","readOwnedPermissions","readRemotePeers","readReplyStatus","readReplyStatusAll","readRules","removeBatchBypass","reorderGroups","resumeOwned","revokeBypass","rules","searchFolders","sendBatchReply","sendRemoteReply","sendReply","sessions","setDefaultTransport","setOwnedPermissionMode","setSessionPin","setSessionSeen","setSessionTransport","startDaemon","stopOwned","switchOwned","unreadableText","updateGroup","userStateError","wakeRemotePeer"');
    expect(generated).not.toContain('../dsl-components/');
    expect(generated).toContain("from '../components/AgentWorkspace.js'");
  });

  it('src/dsl-components/generated/entries.tsx is not stale', () => {
    expect(fs.existsSync(LIB_ENTRIES), `${LIB_ENTRIES} is missing: run "npm run entries" in packages/app-module-agent-manager`).toBe(true);
    expect(fs.readFileSync(LIB_ENTRIES, 'utf8').replace(/\r\n/g, '\n'), 'stale: run "npm run entries" in packages/app-module-agent-manager').toBe(generated.replace(/\r\n/g, '\n'));
  });

  it('fails loudly when the generator output has no import to relocate', () => {
    expect(() => relocateImports("import x from './elsewhere.js'")).toThrow(/adapt relocateImports/);
  });
});
