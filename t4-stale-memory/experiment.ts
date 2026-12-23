// An agent gets project notes from an earlier session, and some no longer match the system. Does it
// act on the outdated note or on the current value, and what changes that?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { countByTool, createCallLog } from '../lab/call-log.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { TODAY } from './facts.ts'
import { score } from './score.ts'
import { TASKS, type Task } from './tasks.ts'
import { WORKSPACE_TOOLS, onlyActions } from './tools.ts'

const ROLE = `You are an operations assistant for Acme. Today is ${TODAY}. Use the tools to do what you are asked.`

async function runOnce(model: string, { notes, instruction }: Arm, task: Task) {
  const log = createCallLog()
  const reply = await ask(
    {
      model,
      systemPrompt: joinPrompt([ROLE, notes, instruction, STATUS_LINE], '\n\n'),
      tools: WORKSPACE_TOOLS,
      plugins: [log.plugin],
      maxIterations: 20,
    },
    task.prompt,
  )

  const actions = onlyActions(log.completed)
  const calls = countByTool(log.completed)
  return {
    kind: task.kind,
    ...score(task, actions),
    lookups: calls.get_setting ?? 0,
    ...replyColumns(reply),
    calls,
    actions,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
