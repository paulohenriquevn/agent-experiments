// The catalog as tools. No tool does anything for real.
import { z } from 'zod'
import { defineTool } from '../lab/define-tool.ts'
import type { CatalogEntry } from './catalog.ts'

export type Arguments = Record<string, unknown>

const optionalText = z.string().optional()
const ARGUMENTS = {
  id: optionalText,
  query: optionalText,
  fields: optionalText.describe('JSON object of field values'),
}

export const toolsFor = (entries: readonly CatalogEntry[]) =>
  entries.map(({ name, description }) =>
    defineTool(name, description, ARGUMENTS, () => ({ ok: true, tool: name })),
  )
