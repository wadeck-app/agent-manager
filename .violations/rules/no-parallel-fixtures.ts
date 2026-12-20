import type { Rule, Violation } from '@wadeck-app/violations-rules'

/**
 * Data situations of the agent-manager module (a session row, an owned session, a reply status, a log) have ONE source:
 * `src/commons/situations/`. Scenarios, stories, component tests and page tests all build from it, so a situation
 * is defined once and the UI is exercised on the same data everywhere.
 *
 * A fixture file anywhere else under the module's `src` is a second definition of the same situations: it drifts
 * from the scenarios and from the backend DTOs. Add the builder to `src/commons/situations/` instead.
 * `src/backend/` is exempt: its fixtures are filesystem sandboxes for the daemon, not UI data.
 */

const SITUATIONS_DIR = 'app-module-agent-manager/src/commons/situations/'
const BACKEND_DIR = 'app-module-agent-manager/src/backend/'
const MODULE_SRC = 'app-module-agent-manager/src/'

export const rule: Rule = {
  id: 'local/no-parallel-fixtures',
  tags: 'shared',
  defaultScope: ['packages/app-module-agent-manager/src/**/*.{ts,tsx}'],
  defaultSeverity: 'error',
  async check(files: string[], _config: Record<never, never>): Promise<Violation[]> {
    const violations: Violation[] = []
    for (const file of files) {
      const path = file.replace(/\\/g, '/')
      if (!path.includes(MODULE_SRC) || path.includes(SITUATIONS_DIR) || path.includes(BACKEND_DIR)) {
        continue
      }
      const name = path.slice(path.lastIndexOf('/') + 1)
      if (!/^[A-Za-z]*[Ff]ixtures?\.tsx?$/.test(name)) {
        continue
      }
      violations.push({
        file,
        line: 1,
        message: `${name} is a fixture file outside src/commons/situations/: data situations have one source. Move the builder there (scenarios, stories and tests all import it), or extend an existing one.`,
      })
    }
    return violations
  },
}

export default rule
