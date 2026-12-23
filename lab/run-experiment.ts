// Runs every case on every arm, as many times as asked, and appends one JSON line per run to
// results-<model>.jsonl in the current folder. A rerun skips the runs that already finished.
//
//   node experiment.ts <model> <repetitions> <arm,arm,...>
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const DEFAULT_MODEL = 'openai-chatgpt/gpt-6.2-sol'
const DEFAULT_REPETITIONS = 5

type Row = Record<string, unknown>

export interface Experiment<Arm, Case extends { id: string }> {
  /** What a case is called in the results: the name of its column. */
  caseName: 'task' | 'case' | 'item'
  cases: readonly Case[]
  /** The setups being compared, by name. */
  arms: Record<string, Arm>
  /** Arms that run only when they are named on the command line. */
  optInArms?: readonly string[]
  runOnce(model: string, arm: Arm, testCase: Case): Promise<Row>
}

export async function runExperiment<Arm, Case extends { id: string }>(
  experiment: Experiment<Arm, Case>,
  args: readonly string[] = process.argv.slice(2),
): Promise<void> {
  const { caseName, cases, arms, runOnce } = experiment
  const { model, repetitions, armNames } = parseArguments(experiment, args)
  const file = `results-${model.split('/').pop()}.jsonl`
  const finished = finishedRuns(file, caseName)

  for (let rep = 0; rep < repetitions; rep++)
    for (const testCase of cases)
      for (const arm of armNames) {
        if (finished.has(runKey(rep, arm, testCase.id))) continue
        const outcome = await measure(() => runOnce(model, arms[arm]!, testCase))
        const line = JSON.stringify({ rep, model, arm, [caseName]: testCase.id, ...outcome })
        appendFileSync(file, `${line}\n`)
        console.log(line.slice(0, 200))
      }
}

function parseArguments<Arm, Case extends { id: string }>(
  { arms, optInArms = [] }: Experiment<Arm, Case>,
  [
    model = DEFAULT_MODEL,
    repetitionsText = String(DEFAULT_REPETITIONS),
    armList,
  ]: readonly string[],
) {
  const repetitions = Number(repetitionsText)
  if (!Number.isInteger(repetitions) || repetitions < 1)
    throw new Error(`The number of repetitions must be a whole number, got "${repetitionsText}".`)

  const known = Object.keys(arms)
  const asked = armList?.split(',')
  const unknown = asked?.filter((name) => !known.includes(name)) ?? []
  if (unknown.length > 0)
    throw new Error(`Unknown arm: ${unknown.join(', ')}. The arms are ${known.join(', ')}.`)

  const armNames = known.filter((name) =>
    asked ? asked.includes(name) : !optInArms.includes(name),
  )
  return { model, repetitions, armNames }
}

/** A failed run becomes a row with its error, so one bad call does not end the experiment. */
async function measure(run: () => Promise<Row>): Promise<Row> {
  const started = Date.now()
  try {
    return { ...(await run()), ms: Date.now() - started }
  } catch (error) {
    return { error: String(error).slice(0, 300) }
  }
}

const runKey = (rep: unknown, arm: unknown, caseId: unknown) => `${rep}|${arm}|${caseId}`

function finishedRuns(file: string, caseName: string): Set<string> {
  if (!existsSync(file)) return new Set()
  const rows = readRows(file).filter((row) => !row.error && row.status === 'finished')
  return new Set(rows.map((row) => runKey(row.rep, row.arm, row[caseName])))
}

export function readRows(file: string): Row[] {
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)
  return lines.map((line) => JSON.parse(line))
}
