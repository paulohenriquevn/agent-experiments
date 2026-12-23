// The scoring code has to give every published run the score that was published.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publishedRows } from '../lab/results.ts'
import { score } from './score.ts'
import { TASKS } from './tasks.ts'

test('scores every published run as it was published', () => {
  const rows = publishedRows(import.meta.dirname)
  assert.ok(rows.length > 0)
  for (const { item, expected, verdict, correct, falsePass, falseFail } of rows) {
    const task = TASKS.find(({ id }) => id === item)
    assert.ok(task, `unknown task ${item}`)
    const published = { expected, verdict, correct, falsePass, falseFail }
    assert.deepEqual(score(task.kind, verdict === 'pass'), published)
  }
})
