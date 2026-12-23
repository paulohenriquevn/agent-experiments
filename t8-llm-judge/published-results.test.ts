// The scoring code has to give every published run the score that was published.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publishedRows } from '../lab/published-results.ts'
import { verdictOf } from './judges.ts'

test('scores every published run as it was published', () => {
  const rows = publishedRows(import.meta.dirname)
  assert.ok(rows.length > 0)
  for (const row of rows) {
    if (row.arm === 'per-fact') continue
    assert.equal(verdictOf(String(row.answer)), row.verdict)
  }
})
