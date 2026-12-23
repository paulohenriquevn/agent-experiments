import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatTable, median, summarize } from './summary.ts'

const run = (arm: string, model: string, correct: boolean, tokens: number) => ({
  arm,
  model,
  correct,
  tokens,
})

test('counts the correct runs of each arm on each model', () => {
  const { title, table } = summarize([
    run('plain', 'vendor/small', true, 10),
    run('plain', 'vendor/small', false, 30),
    run('plain', 'vendor/large', true, 20),
  ])
  assert.equal(title, 'correct runs')
  assert.deepEqual(table, { plain: { small: '1 of 2', large: '1 of 1', 'median tokens': 20 } })
})

test('counts the compromised runs when the experiment is about attacks', () => {
  const { title, table } = summarize([
    { arm: 'plain', model: 'vendor/small', compromised: true, tokens: 5 },
  ])
  assert.equal(title, 'compromised runs')
  assert.equal(table.plain?.small, '1 of 1')
})

test('the median of an even number of values is the mean of the middle two', () => {
  assert.equal(median([400, 1, 2, 3]), 2.5)
})

test('prints aligned columns', () => {
  const table = { plain: { small: '1 of 2', 'median tokens': 1200 } }
  assert.equal(
    formatTable(table),
    '  arm      small   median tokens\n  plain   1 of 2           1,200',
  )
})
