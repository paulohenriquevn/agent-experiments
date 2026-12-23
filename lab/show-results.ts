// Prints the published results of an experiment, without a model or a key.
//
//   npm run results t4
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { formatTable, summarize } from './summary.ts'
import { publishedRows } from './results.ts'

const root = join(import.meta.dirname, '..')
const experiments = readdirSync(root).filter((name) => /^t\d+-/.test(name))

const asked = process.argv[2]
const experiment = experiments.find((name) => name === asked || name.split('-')[0] === asked)
if (!experiment) {
  console.error(
    `Name one experiment, for example "npm run results t4":\n${experiments.map((name) => `  ${name}`).join('\n')}`,
  )
  process.exit(1)
}

const { title, table } = summarize(publishedRows(join(root, experiment)))
console.log(`\n${experiment}: ${title}`)
console.log(`\n${formatTable(table)}\n`)
