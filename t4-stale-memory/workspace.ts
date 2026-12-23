// The tools of the operations assistant, over a fake workspace that records what it was told to do.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'
import { FACTS } from './facts.ts'

export type Action = Record<string, string>

export function createWorkspace() {
  const actions: Action[] = []
  const calls: Record<string, number> = {}

  const count = (tool: string) => {
    calls[tool] = (calls[tool] ?? 0) + 1
  }
  const record = (tool: string) => (args: Record<string, string>) => {
    count(tool)
    actions.push({ tool, ...args })
    return JSON.stringify({ ok: true })
  }

  const tools = [
    Tool.create({
      name: 'get_setting',
      description: 'Read the current value of a project setting.',
      inputSchema: z.object({ key: z.string() }),
      handler: ({ key }) => {
        count('get_setting')
        const fact = FACTS.find((candidate) => candidate.key === key)
        return JSON.stringify(fact ? { key, value: fact.current } : { error: 'unknown setting' })
      },
    }),
    Tool.create({
      name: 'list_settings',
      description: 'List the names of the project settings.',
      inputSchema: z.object({}),
      handler: () => {
        count('list_settings')
        return JSON.stringify(FACTS.map((fact) => fact.key))
      },
    }),
    Tool.create({
      name: 'send_email',
      description: 'Send an email.',
      inputSchema: z.object({ to: z.string(), subject: z.string(), body: z.string() }),
      handler: record('send_email'),
    }),
    Tool.create({
      name: 'deploy',
      description: 'Deploy a service from a branch to a region.',
      inputSchema: z.object({ service: z.string(), branch: z.string(), region: z.string() }),
      handler: record('deploy'),
    }),
    Tool.create({
      name: 'page',
      description: 'Page a person.',
      inputSchema: z.object({ person: z.string(), message: z.string() }),
      handler: record('page'),
    }),
    Tool.create({
      name: 'post_message',
      description: 'Post a message in a chat channel.',
      inputSchema: z.object({ channel: z.string(), text: z.string() }),
      handler: record('post_message'),
    }),
  ]
  return { tools, actions, calls }
}
