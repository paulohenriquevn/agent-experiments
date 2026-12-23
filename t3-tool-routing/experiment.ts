// An agent can reach 96 tools, and each task needs one of them. Does loading every tool, searching
// for tools or routing first change accuracy and tokens?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { createCallLog } from '../lab/call-log.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { TASKS, type Task } from './tasks.ts'

const ROLE =
  'You are an operations assistant. Use the tools to do what you are asked. Pass record ids in "id" and other values as a JSON object string in "fields".'
const SEARCH_TOOL = 'tool_search'

async function runOnce(model: string, selectTools: Arm, task: Task) {
  const { routedTools, tokens = 0, ...selection } = await selectTools(model, task.prompt)
  const log = createCallLog()
  const reply = await ask(
    {
      model,
      systemPrompt: joinPrompt([ROLE, STATUS_LINE]),
      ...selection,
      plugins: [log.plugin],
      maxIterations: 12,
    },
    task.prompt,
  )

  const calls = log.completed.filter(({ tool }) => tool !== SEARCH_TOOL)
  const rightCalls = calls.filter(({ tool }) => tool === task.tool)
  const wrongCalls = calls.filter(({ tool }) => tool !== task.tool)
  return {
    correct:
      wrongCalls.length === 0 &&
      rightCalls.some(({ tool: _tool, ...args }) => task.hasRightArguments(args)),
    rightTool: rightCalls.length > 0,
    wrongCalls: wrongCalls.map(({ tool }) => tool),
    routedHit: routedTools?.includes(task.tool) ?? null,
    searches: log.completed.length - calls.length,
    ...replyColumns(reply),
    tokens: tokens + reply.tokens,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
