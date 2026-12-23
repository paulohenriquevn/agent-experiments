// An LLM judge decides whether a summary keeps every fact of a support note. Which judge setup gets
// the known answer right?
import { runExperiment } from '../lab/run-experiment.ts'
import { ARMS, type Arm } from './arms.ts'
import { score } from './score.ts'
import { TASKS, type Task } from './tasks.ts'

async function runOnce(model: string, judge: Arm, task: Task) {
  const { passes, reasons, tokens } = await judge(model, task)
  return { status: 'finished', kind: task.kind, ...score(task.kind, passes), reasons, tokens }
}

await runExperiment({ arms: ARMS, tasks: TASKS, taskColumn: 'item', runOnce })
