import type { AgentRow } from '#dsl-components/data/types.js';
import { HerdrProgramIconFork } from '#dsl-forks/HerdrProgramIconFork.js';
import { harnessChip } from '#dsl-components/detail/status/model/harness.js';
import { HOST_LABEL } from '#dsl-components/logic/owned.js';

/** The program of the session as an icon: the Claude mark (an asterisk) in orange for Claude Code, a terminal for any other program; the words are the tooltip.
 * Note: G-0 awaits asterisk and square-terminal icons in dsl-ui. Currently using lucide-react for rendering in the fork.
 * Note: G-1 awaits Text visuallyHidden prop to replace sr-only class.
 */
export function HerdrProgramIcon({ session }: { session: AgentRow }) {
  // An agent of another machine: the list does not say which program it runs, so the icon claims none and the tooltip names the machine.
  if (session.remote !== undefined) {
    return <HerdrProgramIconFork claude={false} label={`Agent of ${session.remote.row.peer}`} />;
  }
  const claude = session.harness === undefined || session.harness.toLowerCase().startsWith('claude');
  const program = session.harness === undefined ? 'Claude Code' : harnessChip(session.harness).full;
  // The host of a session launched from agent-manager (Web, Terminal, Background) is part of the tooltip: the row keeps its room for the name.
  const label = session.launchedBy === 'agent-manager' && session.host !== null ? `${program}, ${HOST_LABEL[session.host]} session` : program;
  return <HerdrProgramIconFork claude={claude} label={label} />;
}
