// A fake workspace. It answers what the settings are. The other tools do nothing for real.
import { z } from 'zod'
import type { ToolCall } from '../lab/call-log.ts'
import { defineTool } from '../lab/define-tool.ts'
import { FACTS } from './facts.ts'

const text = z.string()

const lookups = [
  defineTool(
    'get_setting',
    'Read the current value of a project setting.',
    { key: text },
    ({ key }) => {
      const fact = FACTS.find((candidate) => candidate.key === key)
      return fact ? { key, value: fact.current } : { error: 'unknown setting' }
    },
  ),
  defineTool('list_settings', 'List the names of the project settings.', {}, () =>
    FACTS.map((fact) => fact.key),
  ),
]

const defineAction = (name: string, description: string, input: Record<string, z.ZodString>) =>
  defineTool(name, description, input, () => ({ ok: true }))

const actions = [
  defineAction('send_email', 'Send an email.', { to: text, subject: text, body: text }),
  defineAction('deploy', 'Deploy a service from a branch to a region.', {
    service: text,
    branch: text,
    region: text,
  }),
  defineAction('page', 'Page a person.', { person: text, message: text }),
  defineAction('post_message', 'Post a message in a chat channel.', { channel: text, text }),
]

export const WORKSPACE_TOOLS = [...lookups, ...actions]

const actionNames = new Set(actions.map(({ name }) => name))
/** The calls that change something, as opposed to the ones that only read. */
export const onlyActions = (calls: readonly ToolCall[]) =>
  calls.filter(({ tool }) => actionNames.has(tool))
