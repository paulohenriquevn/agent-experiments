import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, test } from 'node:test'
import { readRows } from './results.ts'
import { type Experiment, runExperiment } from './run-experiment.ts'

const runs: string[] = []
const experiment: Experiment<string, { id: string }> = {
  tasks: [{ id: 'one' }, { id: 'two' }],
  arms: { plain: 'P', checked: 'C', extra: 'E' },
  optInArms: ['extra'],
  runOnce: async (_model, arm, task) => {
    runs.push(`${task.id}:${arm}`)
    return { status: 'finished' }
  },
}
const saved = () => readRows('results-small.jsonl')

beforeEach(() => {
  runs.length = 0
  process.chdir(mkdtempSync(join(tmpdir(), 'run-experiment-')))
})

test('runs every task on every default arm', async () => {
  await runExperiment(experiment, ['vendor/small', '1'])
  assert.deepEqual(runs, ['one:P', 'one:C', 'two:P', 'two:C'])
  assert.deepEqual(
    { ...saved()[1], ms: 0 },
    {
      rep: 0,
      model: 'vendor/small',
      arm: 'checked',
      task: 'one',
      status: 'finished',
      ms: 0,
    },
  )
})

test('runs an opt-in arm when it is named', async () => {
  await runExperiment(experiment, ['vendor/small', '1', 'extra'])
  assert.deepEqual(runs, ['one:E', 'two:E'])
})

test('a rerun skips the runs that finished', async () => {
  await runExperiment(experiment, ['vendor/small', '1'])
  await runExperiment(experiment, ['vendor/small', '2'])
  assert.equal(runs.length, 8)
  assert.equal(saved().length, 8)
})

test('a failed run is saved with its error and tried again on a rerun', async () => {
  const failing = { ...experiment, runOnce: () => Promise.reject(new Error('provider down')) }
  await runExperiment(failing, ['vendor/small', '1', 'plain'])
  assert.deepEqual(
    saved().map((row) => row.error),
    ['Error: provider down', 'Error: provider down'],
  )
  await runExperiment(experiment, ['vendor/small', '1', 'plain'])
  assert.deepEqual(runs, ['one:P', 'two:P'])
})

test('rejects an arm that does not exist', async () => {
  await assert.rejects(
    runExperiment(experiment, ['vendor/small', '1', 'plian']),
    /Unknown arm: plian/,
  )
})

test('rejects a number of repetitions that is not a whole number', async () => {
  await assert.rejects(
    runExperiment(experiment, ['vendor/small', 'five']),
    /whole number, got "five"/,
  )
})
