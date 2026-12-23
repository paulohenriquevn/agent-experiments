// Results are JSON Lines: one run per line, in results-<model>.jsonl.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { loadJsonl } from 'loopzero-sdk/eval'

export type Row = Record<string, unknown>

export const readRows = (file: string): Row[] => (existsSync(file) ? [...loadJsonl(file)] : [])

/** The published runs of an experiment that ended without an error. */
export function publishedRows(experimentFolder: string): Row[] {
  const folder = join(experimentFolder, 'results')
  const files = readdirSync(folder).filter((name) => name.endsWith('.jsonl'))
  return files.flatMap((name) => readRows(join(folder, name))).filter((row) => !row.error)
}
