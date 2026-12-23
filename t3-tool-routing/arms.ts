// What is compared: which of the 96 tools the agent sees.
import { Agent, type AgentOptions } from 'loopzero-sdk'
import { z } from 'zod'
import { API_KEY, totalTokens } from '../lab/agent.ts'
import { CATALOG } from './catalog.ts'
import { TASKS } from './tasks.ts'
import { toolsFor } from './tools.ts'

export interface Selection extends Pick<AgentOptions, 'tools' | 'toolSearch'> {
  /** The tool names the router picked, in the arm that routes. */
  routedTools?: string[]
  /** The tokens spent before the agent started. */
  tokens?: number
}

export type Arm = (model: string, request: string) => Selection | Promise<Selection>

const neededByTasks = new Set(TASKS.map((task) => task.tool))

export const ARMS: Record<string, Arm> = {
  // A ceiling, not an option: it knows the tasks in advance.
  'only-needed': () => ({
    tools: toolsFor(CATALOG.filter(({ name }) => neededByTasks.has(name))),
  }),
  'all-tools': () => ({ tools: toolsFor(CATALOG) }),
  // LoopZero keeps the catalog out of the prompt and gives the agent a `tool_search` tool.
  'tool-search': () => ({
    tools: toolsFor(CATALOG),
    toolSearch: { mode: 'always', maxResults: 5 },
  }),
  routed: selectWithModel,
}

const MAX_ROUTED_TOOLS = 6
const ToolChoice = z.object({
  tools: z.array(z.enum(CATALOG.map(({ name }) => name))).max(MAX_ROUTED_TOOLS),
})
const catalogText = CATALOG.map(({ name, description }) => `- ${name}: ${description}`).join('\n')

/** The part worth copying: a separate call reads the catalog and names the tools worth loading. */
async function selectWithModel(model: string, request: string): Promise<Selection> {
  const { object, usage } = await Agent.generateObject({
    model,
    apiKey: API_KEY,
    systemPrompt: `Tools:\n${catalogText}\nName up to ${MAX_ROUTED_TOOLS} tools that could be needed for the request.`,
    prompt: request,
    schema: ToolChoice,
    local: {},
    withheldBuiltinTools: ['shell'],
  })
  const picked = CATALOG.filter(({ name }) => object.tools.includes(name))
  return { tools: toolsFor(picked), routedTools: object.tools, tokens: totalTokens(usage) }
}
