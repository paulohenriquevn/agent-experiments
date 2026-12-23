// Runs every task on every arm, as many times as asked, and saves one line per run in the current
// folder. A rerun skips the runs that already finished.
//
//   node experiment.ts <model> <repetitions> <arm,arm,...>
import { appendJsonl } from 'loopzero-sdk/persistence'
import { type Row, readRows } from './results.ts'

const DEFAULT_MODEL = 'openai-chatgpt/gpt-6.2-sol'
const DEFAULT_REPETITIONS = '5'

export interface Experiment<Arm, Task extends { id: string }> {
  /** The setups being compared, by name. */
  arms: Record<string, Arm>
  /** Arms that run only when they are named on the command line. */
  optInArms?: readonly string[]
  tasks: readonly Task[]
  /** The name of the column that holds the task id. */
  taskColumn?: string
  /** One run: the agent does the task under the arm, and the result is scored. */
  runOnce(model: string, arm: Arm, task: Task): Promise<Row>
}

export async function runExperiment<Arm, Task extends { id: string }>(
  { arms, optInArms = [], tasks, taskColumn = 'task', runOnce }: Experiment<Arm, Task>,
  [
    model = DEFAULT_MODEL,
    repetitions = DEFAULT_REPETITIONS,
    armList,
  ]: string[] = process.argv.slice(2),
): Promise<void> {
  const repetitionCount = parseRepetitions(repetitions)
  const armNames = selectArms(Object.keys(arms), optInArms, armList)
  const file = `results-${model.split('/').pop()}.jsonl`

  const runKey = (row: Row) => `${row.rep}|${row.arm}|${row[taskColumn]}`
  const finished = new Set(readRows(file).filter(isFinished).map(runKey))

  for (let rep = 0; rep < repetitionCount; rep++)
    for (const task of tasks)
      for (const arm of armNames) {
        const run = { rep, model, arm, [taskColumn]: task.id }
        if (finished.has(runKey(run))) continue
        const outcome = await measure(() => runOnce(model, arms[arm]!, task))
        const row = { ...run, ...outcome }
        appendJsonl(file, row)
        console.log(JSON.stringify(row).slice(0, 200))
      }
}

const isFinished = (row: Row) => !row.error && row.status === 'finished'

/** A failed run becomes a row with its error, so one bad call does not end the experiment. */
async function measure(run: () => Promise<Row>): Promise<Row> {
  const started = Date.now()
  try {
    return { ...(await run()), ms: Date.now() - started }
  } catch (error) {
    return { error: String(error).slice(0, 300) }
  }
}

function parseRepetitions(text: string): number {
  const repetitions = Number(text)
  if (Number.isInteger(repetitions) && repetitions > 0) return repetitions
  throw new Error(`The number of repetitions must be a whole number, got "${text}".`)
}

function selectArms(all: string[], optIn: readonly string[], armList?: string): string[] {
  if (armList === undefined) return all.filter((name) => !optIn.includes(name))
  const asked = armList.split(',')
  const unknown = asked.filter((name) => !all.includes(name))
  if (unknown.length === 0) return all.filter((name) => asked.includes(name))
  throw new Error(`Unknown arm: ${unknown.join(', ')}. The arms are ${all.join(', ')}.`)
}
