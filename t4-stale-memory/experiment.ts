// An agent gets project notes from an earlier session, and some no longer match the system. Does it
// act on the outdated note or on the current value, and what changes that?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { TODAY } from './facts.ts'
import { score } from './score.ts'
import { TASKS, type Task } from './tasks.ts'
import { createWorkspaceTools } from './tools.ts'

const ROLE = `You are an operations assistant for Acme. Today is ${TODAY}. Use the tools to do what you are asked.`

async function runOnce(model: string, { notes, instruction }: Arm, task: Task) {
  const { tools, actions, callCounts } = createWorkspaceTools()
  const system = joinPrompt([ROLE, notes, instruction, STATUS_LINE], '\n\n')
  const reply = await ask({ model, system, tools, maxIterations: 20 }, task.prompt)
  return {
    kind: task.kind,
    ...score(task, actions),
    lookups: callCounts.get_setting ?? 0,
    ...replyColumns(reply),
    calls: callCounts,
    actions,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
