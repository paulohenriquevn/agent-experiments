import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TASKS } from './tasks.ts'
import { DEFINITIONS, searchDefinitions } from './tools.ts'

test('there are 96 tools and every task needs one of them', () => {
  const names = new Set(DEFINITIONS.map(({ name }) => name))
  assert.equal(names.size, 96)
  assert.deepEqual(
    TASKS.filter((task) => !names.has(task.tool)),
    [],
  )
})

test('search ranks the tool that matches more words first', () => {
  const [best] = searchDefinitions('create invoice payment reminder')
  assert.equal(best?.name, 'invoice_reminder_create')
})

test('search returns nothing when no word matches', () => {
  assert.deepEqual(searchDefinitions('zebra'), [])
})
