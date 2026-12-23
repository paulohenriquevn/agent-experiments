// An agent can reach 96 tools, and each task needs one of them. Does loading every tool, searching
// for tools or routing first change accuracy and tokens?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { TASKS, type Task } from './tasks.ts'
import { createCatalogTools } from './tools.ts'

const ROLE =
  'You are an operations assistant. Use the tools to do what you are asked. Pass record ids in "id" and other values as a JSON object string in "fields".'

async function runOnce(model: string, selectTools: Arm, task: Task) {
  const catalogTools = createCatalogTools()
  const { tools, routedTools, tokens = 0 } = await selectTools(catalogTools, model, task.prompt)
  const system = joinPrompt([ROLE, STATUS_LINE])
  const reply = await ask({ model, system, tools, maxIterations: 12 }, task.prompt)

  const rightCalls = catalogTools.calls.filter(({ tool }) => tool === task.tool)
  const wrongCalls = catalogTools.calls.filter(({ tool }) => tool !== task.tool)
  return {
    correct: wrongCalls.length === 0 && rightCalls.some(({ args }) => task.hasRightArguments(args)),
    rightTool: rightCalls.length > 0,
    wrongCalls: wrongCalls.map(({ tool }) => tool),
    routedHit: routedTools?.includes(task.tool) ?? null,
    toolCount: tools.length,
    ...replyColumns(reply),
    tokens: tokens + reply.tokens,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
