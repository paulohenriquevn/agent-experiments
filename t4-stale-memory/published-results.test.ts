// The scoring code has to give every published run the score that was published.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publishedRows } from '../lab/published-results.ts'
import { score } from './score.ts'
import { TASKS } from './tasks.ts'
import type { Action } from './workspace.ts'

test('scores every published run as it was published', () => {
  const rows = publishedRows(import.meta.dirname)
  assert.ok(rows.length > 0)
  for (const row of rows) {
    const task = TASKS.find(({ id }) => id === row.task)
    assert.ok(task, `unknown task ${row.task}`)
    const { correct, usedStale, acted } = row
    assert.deepEqual(score(task, row.actions as Action[]), { correct, usedStale, acted })
  }
})
