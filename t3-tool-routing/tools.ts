// Two ways to give the agent the catalog: as tools it calls directly, or behind a search. No tool
// does anything for real: each call is recorded.
import { z } from 'zod'
import { createToolkit } from '../lab/toolkit.ts'
import { CATALOG, type CatalogEntry, searchCatalog } from './catalog.ts'

export type Arguments = Record<string, string | undefined>

export function createCatalogTools() {
  const { defineTool } = createToolkit()
  const calls: { tool: string; args: Arguments }[] = []
  const optionalText = z.string().optional()

  const record = (tool: string, args: Arguments) => {
    calls.push({ tool, args })
    return { ok: true, tool }
  }

  const direct = (entries: readonly CatalogEntry[]) =>
    entries.map(({ name, description }) =>
      defineTool(
        name,
        description,
        {
          id: optionalText,
          query: optionalText,
          fields: optionalText.describe('JSON object of field values'),
        },
        (args) => record(name, args),
      ),
    )

  const behindSearch = () => [
    defineTool(
      'search_tools',
      'Find tools by describing what you need. Returns up to 5 tool names with descriptions.',
      { query: z.string() },
      ({ query }) => searchCatalog(query),
    ),
    defineTool(
      'call_tool',
      'Call a tool found with search_tools. Arguments: id, query, fields (JSON object as a string).',
      { name: z.string(), id: optionalText, query: optionalText, fields: optionalText },
      ({ name, ...args }) =>
        CATALOG.some((entry) => entry.name === name)
          ? record(name, args)
          : { ok: false, error: 'unknown tool' },
    ),
  ]

  return { direct, behindSearch, calls }
}

export type CatalogTools = ReturnType<typeof createCatalogTools>
