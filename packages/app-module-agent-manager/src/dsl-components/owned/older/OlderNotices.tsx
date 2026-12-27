import { Banner, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { failureText } from '#dsl-components/data/http.js';
import { StartDaemon } from '#dsl-components/launch/daemon/StartDaemon.js';
import type { OlderSessionsOk } from '#dsl-components/shared.js';

/** The warnings above the rows: the daemon (down, or not asked), the registry and the folders that could not be read. The rows are always kept. */
export function OlderNotices({ list, daemonDown }: { list: OlderSessionsOk; daemonDown: boolean }) {
  return (
    <VerticalStack gap="gap-2">
      {daemonDown ? (
        <Banner variant="warning">
          <VerticalStack gap="gap-2" data-older-daemon-down="">
            <Text text="The agent-manager daemon is not running: the sessions are listed, but Resume needs it." size="sm" />
            <StartDaemon size="sm" />
          </VerticalStack>
        </Banner>
      ) : list.ownedUnknown ? (
        <Banner variant="warning">{`The daemon could not be asked, so a session it already owns may be listed. ${list.ownedError === null ? '' : failureText(list.ownedError, 200)}`}</Banner>
      ) : null}
      {list.registryProblem === null ? null : <Banner variant="warning">{`The Claude Code session registry could not be read, so a session that is still running may be listed. ${failureText(list.registryProblem, 200)}`}</Banner>}
      {list.unreadableFolders === 0 ? null : <Banner variant="warning">{`${list.unreadableFolders} project ${list.unreadableFolders === 1 ? 'folder' : 'folders'} could not be listed: their sessions are missing from this list. Check the permissions of the Claude Code projects folder.`}</Banner>}
    </VerticalStack>
  );
}
