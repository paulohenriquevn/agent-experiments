// What is compared: which of the 96 tools the agent sees.
import { type AgentSetup, ask } from '../lab/agent.ts'
import { CATALOG } from './catalog.ts'
import { TASKS } from './tasks.ts'
import type { CatalogTools } from './tools.ts'

export interface Selection {
  tools: NonNullable<AgentSetup['tools']>
  /** The tool names the router picked, in the arm that routes. */
  routedTools?: string[]
  /** The tokens spent before the agent started. */
  tokens?: number
}

export type Arm = (
  tools: CatalogTools,
  model: string,
  request: string,
) => Selection | Promise<Selection>

const neededByTasks = new Set(TASKS.map((task) => task.tool))

export const ARMS: Record<string, Arm> = {
  // A ceiling, not an option: it knows the tasks in advance.
  'only-needed': ({ direct }) => ({
    tools: direct(CATALOG.filter(({ name }) => neededByTasks.has(name))),
  }),
  'all-tools': ({ direct }) => ({ tools: direct(CATALOG) }),
  'tool-search': ({ behindSearch }) => ({ tools: behindSearch() }),
  routed: selectWithModel,
}

const MAX_ROUTED_TOOLS = 6

/** A separate model call reads the whole catalog and names the tools the request could need. */
async function selectWithModel({ direct }: CatalogTools, model: string, request: string) {
  const catalog = CATALOG.map(({ name, description }) => `- ${name}: ${description}`).join('\n')
  const system = `Tools:\n${catalog}\nList the names of up to ${MAX_ROUTED_TOOLS} tools that could be needed for the request, one per line, names only.`
  const { text, tokens } = await ask({ model, system, maxIterations: 1 }, request)

  const isNamed = (tool: string) => new RegExp(`\\b${tool}\\b`).test(text)
  const picked = CATALOG.filter(({ name }) => isNamed(name)).slice(0, MAX_ROUTED_TOOLS)
  return { tools: direct(picked), routedTools: picked.map(({ name }) => name), tokens }
}
