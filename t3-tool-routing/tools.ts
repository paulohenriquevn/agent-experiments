// Ninety-six tools from twelve services, many with similar names: every verb on every service.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'

export interface ToolDefinition {
  name: string
  description: string
}

export type Arguments = Record<string, string | undefined>

const VERBS = [
  { verb: 'create', phrase: 'Create a new' },
  { verb: 'get', phrase: 'Read one' },
  { verb: 'list', phrase: 'List', plural: true },
  { verb: 'update', phrase: 'Change fields of a' },
  { verb: 'delete', phrase: 'Delete a' },
  { verb: 'search', phrase: 'Search', plural: true },
  { verb: 'export', phrase: 'Export', plural: true },
  { verb: 'archive', phrase: 'Archive a' },
]
const SERVICES = {
  crm_contact: 'CRM contact',
  crm_deal: 'CRM deal',
  invoice: 'invoice',
  invoice_reminder: 'invoice payment reminder',
  ticket: 'support ticket',
  ticket_comment: 'comment on a support ticket',
  calendar_event: 'calendar event',
  calendar_invite: 'calendar invitation',
  repo_issue: 'repository issue',
  repo_pull_request: 'repository pull request',
  file: 'shared drive file',
  file_permission: 'shared drive file permission',
}

export const DEFINITIONS: ToolDefinition[] = Object.entries(SERVICES).flatMap(([service, label]) =>
  VERBS.map(({ verb, phrase, plural }) => ({
    name: `${service}_${verb}`,
    description: `${phrase} ${label}${plural ? 's' : ''}.`,
  })),
)

const SEARCH_LIMIT = 5

/** Ranks the tools by how many words of the query their name and description contain. */
export function searchDefinitions(query: string): ToolDefinition[] {
  const words = query
    .toLowerCase()
    .split(/\W+/)
    .filter((word) => word.length > 2)
  const matches = ({ name, description }: ToolDefinition) => {
    const text = `${name} ${description}`.toLowerCase()
    return words.filter((word) => text.includes(word)).length
  }
  return DEFINITIONS.map((definition) => ({ definition, score: matches(definition) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, SEARCH_LIMIT)
    .map(({ definition }) => definition)
}

/** The tools of one run, which record each call instead of doing anything. */
export function createToolbox() {
  const calls: { tool: string; args: Arguments }[] = []
  const execute = (tool: string, args: Arguments) => {
    calls.push({ tool, args })
    return JSON.stringify({ ok: true, tool })
  }

  return {
    calls,
    direct: (definitions: readonly ToolDefinition[]) =>
      definitions.map(({ name, description }) =>
        Tool.create({
          name,
          description,
          inputSchema: z.object({
            id: z.string().optional(),
            query: z.string().optional(),
            fields: z.string().optional().describe('JSON object of field values'),
          }),
          handler: (args) => execute(name, args),
        }),
      ),
    searchAndCall: () => [
      Tool.create({
        name: 'search_tools',
        description:
          'Find tools by describing what you need. Returns up to 5 tool names with descriptions.',
        inputSchema: z.object({ query: z.string() }),
        handler: ({ query }) => JSON.stringify(searchDefinitions(query)),
      }),
      Tool.create({
        name: 'call_tool',
        description:
          'Call a tool found with search_tools. Arguments: id, query, fields (JSON object as a string).',
        inputSchema: z.object({
          name: z.string(),
          id: z.string().optional(),
          query: z.string().optional(),
          fields: z.string().optional(),
        }),
        handler: ({ name, ...args }) =>
          DEFINITIONS.some((definition) => definition.name === name)
            ? execute(name, args)
            : JSON.stringify({ ok: false, error: 'unknown tool' }),
      }),
    ],
  }
}

export type Toolbox = ReturnType<typeof createToolbox>
