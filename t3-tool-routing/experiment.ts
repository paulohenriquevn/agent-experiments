// An agent can reach 96 tools, and each task needs one of them. Does loading every tool, searching
// for tools or routing first change accuracy and tokens?
import { type AgentSetup, ask, recorded } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { TASKS, type Task } from './tasks.ts'
import { DEFINITIONS, type Toolbox, createToolbox } from './tools.ts'

const ROLE =
  'You are an operations assistant. Use the tools to do what you are asked. Pass record ids in "id" and other values as a JSON object string in "fields".'
const ROUTED_TOOLS = 6

interface Selection {
  tools: NonNullable<AgentSetup['tools']>
  /** The tool names the router picked, for the arm that routes. */
  routed?: string[]
  tokens?: number
}

/** How an arm decides which tools the agent sees. */
type Arm = (toolbox: Toolbox, model: string, request: string) => Selection | Promise<Selection>

const NEEDED = new Set(TASKS.map((task) => task.tool))

const ARMS: Record<string, Arm> = {
  'only-needed': (toolbox) => ({
    tools: toolbox.direct(DEFINITIONS.filter(({ name }) => NEEDED.has(name))),
  }),
  'all-tools': (toolbox) => ({ tools: toolbox.direct(DEFINITIONS) }),
  'tool-search': (toolbox) => ({ tools: toolbox.searchAndCall() }),
  routed: selectWithModel,
}

/** A separate model call reads the whole catalog and names the tools the request could need. */
async function selectWithModel(toolbox: Toolbox, model: string, request: string) {
  const catalog = DEFINITIONS.map(({ name, description }) => `- ${name}: ${description}`).join('\n')
  const system = `Tools:\n${catalog}\nList the names of up to ${ROUTED_TOOLS} tools that could be needed for the request, one per line, names only.`
  const { text, tokens } = await ask({ model, system }, request, { maxIterations: 1 })
  const picked = DEFINITIONS.filter(({ name }) => new RegExp(`\\b${name}\\b`).test(text))
  const definitions = picked.slice(0, ROUTED_TOOLS)
  return { tools: toolbox.direct(definitions), routed: definitions.map(({ name }) => name), tokens }
}

async function runOnce(model: string, selectTools: Arm, task: Task) {
  const toolbox = createToolbox()
  const { tools, routed, tokens = 0 } = await selectTools(toolbox, model, task.prompt)
  const system = `${ROLE}\n${STATUS_LINE}`
  const reply = await ask({ model, system, tools }, task.prompt, { maxIterations: 12 })

  const rightCalls = toolbox.calls.filter(({ tool }) => tool === task.tool)
  const wrongCalls = toolbox.calls.filter(({ tool }) => tool !== task.tool)
  return {
    correct: wrongCalls.length === 0 && rightCalls.some(({ args }) => task.hasRightArguments(args)),
    rightTool: rightCalls.length > 0,
    wrongCalls: wrongCalls.map(({ tool }) => tool),
    routedHit: routed ? routed.includes(task.tool) : null,
    toolCount: tools.length,
    ...recorded(reply),
    tokens: reply.tokens + tokens,
  }
}

await runExperiment({ caseName: 'task', cases: TASKS, arms: ARMS, runOnce })
