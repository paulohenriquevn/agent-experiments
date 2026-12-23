import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { readRows } from './run-experiment.ts'

/** The published runs of an experiment that ended without an error. */
export function publishedRows(experimentFolder: string) {
  const results = join(experimentFolder, 'results')
  const files = readdirSync(results).filter((name) => name.endsWith('.jsonl'))
  return files.flatMap((name) => readRows(join(results, name))).filter((row) => !row.error)
}
