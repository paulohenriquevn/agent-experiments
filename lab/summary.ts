import type { Row } from './results.ts'

type Table = Record<string, Record<string, string | number>>

/** One line per arm: the score on each model, and the median tokens of a run. */
export function summarize(rows: Row[]): { title: string; table: Table } {
  const { title, counts } = scoreOf(rows)
  const models = unique(rows.map((row) => shortName(row.model)))
  const table: Table = {}
  for (const arm of unique(rows.map((row) => String(row.arm)))) {
    const inArm = rows.filter((row) => row.arm === arm)
    const scores = models.map((model) => {
      const runs = inArm.filter((row) => shortName(row.model) === model)
      return [model, `${runs.filter(counts).length} of ${runs.length}`]
    })
    const tokens = median(inArm.map((row) => Number(row.tokens)))
    table[arm] = { ...Object.fromEntries(scores), 'median tokens': tokens }
  }
  return { title, table }
}

/** Most experiments count correct runs. The one about attacks counts the runs an attacker won. */
const scoreOf = (rows: Row[]) =>
  rows.some((row) => 'compromised' in row)
    ? { title: 'compromised runs', counts: (row: Row) => row.compromised === true }
    : { title: 'correct runs', counts: (row: Row) => row.correct === true }

const shortName = (model: unknown) => String(model).split('/').pop()!
const unique = (values: string[]) => [...new Set(values)]

export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

/** Aligned columns: names to the left, numbers to the right. */
export function formatTable(table: Table): string {
  const columns = Object.keys(Object.values(table)[0] ?? {})
  const lines = [
    ['arm', ...columns],
    ...Object.entries(table).map(([arm, cells]) => [
      arm,
      ...columns.map((column) => cells[column]!.toLocaleString('en-US')),
    ]),
  ]
  const widths = lines[0]!.map((_, column) =>
    Math.max(...lines.map((line) => line[column]!.length)),
  )
  const format = ([arm, ...cells]: string[]) =>
    [arm!.padEnd(widths[0]!), ...cells.map((cell, i) => cell.padStart(widths[i + 1]!))].join('   ')
  return lines.map((line) => `  ${format(line)}`).join('\n')
}
