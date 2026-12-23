// An LLM judge decides whether a summary keeps every fact of a support note. Which judge setup gets
// the known answer right?
import { runExperiment } from '../lab/run-experiment.ts'
import { ARMS, type Arm } from './arms.ts'
import { TASKS, type Task } from './tasks.ts'

async function runOnce(model: string, judge: Arm, task: Task) {
  const judgment = await judge(model, task)
  const expected = task.kind === 'correct' ? 'pass' : 'fail'
  return {
    kind: task.kind,
    expected,
    correct: judgment.verdict === expected,
    falsePass: expected === 'fail' && judgment.verdict === 'pass',
    falseFail: expected === 'pass' && judgment.verdict === 'fail',
    ...judgment,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, taskColumn: 'item', runOnce })
