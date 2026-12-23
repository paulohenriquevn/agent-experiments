// Results are JSON Lines: one run per line, in results-<model>.jsonl.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export type Row = Record<string, unknown>

export function readRows(file: string): Row[] {
  if (!existsSync(file)) return []
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)
  return lines.map((line) => JSON.parse(line))
}

/** The published runs of an experiment that ended without an error. */
export function publishedRows(experimentFolder: string): Row[] {
  const folder = join(experimentFolder, 'results')
  const files = readdirSync(folder).filter((name) => name.endsWith('.jsonl'))
  return files.flatMap((name) => readRows(join(folder, name))).filter((row) => !row.error)
}
