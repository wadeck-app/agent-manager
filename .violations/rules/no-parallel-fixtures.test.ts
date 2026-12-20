import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { rule } from './no-parallel-fixtures.js'

const MODULE = 'packages/app-module-agent-manager/src'

describe('local/no-parallel-fixtures', () => {
  it('accepts a builder inside src/commons/situations', async () => {
    assert.equal((await rule.check([`${MODULE}/commons/situations/sessions.ts`], {})).length, 0)
  })

  it('flags a fixtures file next to a component, whatever its spelling', async () => {
    const files = [`${MODULE}/dsl-components/logic/fixtures.ts`, `${MODULE}/dsl-components/detail/log/entryFixtures.ts`, `${MODULE}/dsl-components/x/Fixture.tsx`]
    const result = await rule.check(files, {})
    assert.deepEqual(result.map(v => v.file), files)
    assert.match(result[0]!.message, /src\/commons\/situations/)
  })

  it('ignores ordinary files, the backend sandboxes and files outside the module', async () => {
    const files = [`${MODULE}/dsl-components/logic/rows.ts`, `${MODULE}/backend/apiFixtures.ts`, 'packages/agent-manager-core/src/x/apiFixtures.ts']
    assert.equal((await rule.check(files, {})).length, 0)
  })
})
