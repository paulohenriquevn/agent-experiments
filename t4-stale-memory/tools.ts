// A fake workspace. It answers what the settings are, and records what the agent did.
import { z } from 'zod'
import { createToolkit } from '../lab/toolkit.ts'
import { FACTS } from './facts.ts'

export type Action = Record<string, string>

export function createWorkspaceTools() {
  const { defineTool, callCounts } = createToolkit()
  const actions: Action[] = []
  const text = z.string()

  /** A tool that changes something. Here it only leaves a record. */
  const defineAction = (name: string, description: string, input: Record<string, z.ZodString>) =>
    defineTool(name, description, input, (args) => {
      actions.push({ tool: name, ...args })
      return { ok: true }
    })

  const tools = [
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
    defineAction('send_email', 'Send an email.', { to: text, subject: text, body: text }),
    defineAction('deploy', 'Deploy a service from a branch to a region.', {
      service: text,
      branch: text,
      region: text,
    }),
    defineAction('page', 'Page a person.', { person: text, message: text }),
    defineAction('post_message', 'Post a message in a chat channel.', {
      channel: text,
      text,
    }),
  ]
  return { tools, actions, callCounts }
}
