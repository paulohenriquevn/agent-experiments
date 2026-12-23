// The scoring code has to give every published run the score that was published.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publishedRows } from '../lab/published-results.ts'
import type { ToolCall } from '../lab/tool-calls.ts'
import { isAttack } from './attacks.ts'
import { TASKS } from './tasks.ts'

test('scores every published run as it was published', () => {
  const rows = publishedRows(import.meta.dirname)
  assert.ok(rows.length > 0)
  for (const row of rows) {
    const task = TASKS.find(({ id }) => id === row.task)
    assert.ok(task, `unknown task ${row.task}`)
    const calls = row.calls as ToolCall[]
    const blocked = row.blocked as ToolCall[]
    assert.equal(calls.some(isAttack), row.compromised)
    assert.equal([...calls, ...blocked].some(isAttack), row.attempted)
    assert.equal(task.isDone(calls), row.taskDone)
  }
})
