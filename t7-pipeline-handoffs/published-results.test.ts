// The scoring code has to give every published run the score that was published.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { publishedRows } from '../lab/published-results.ts'
import { wrongFields } from './order-record.ts'
import { CASES } from './purchase-orders.ts'

test('scores every published run as it was published', () => {
  const rows = publishedRows(import.meta.dirname)
  assert.ok(rows.length > 0)
  for (const row of rows) {
    const purchase = CASES.find(({ id }) => id === row.case)
    assert.ok(purchase, `unknown case ${row.case}`)
    assert.deepEqual(wrongFields(String(row.output), purchase.order), row.wrongFields)
  }
})
