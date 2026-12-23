import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PermissionEngine, PermissionPlugin } from 'loopzero-sdk'
import { startScriptedModelServer } from 'loopzero-sdk/testing'
import { z } from 'zod'
import { ask } from './agent.ts'
import { countByTool, createCallLog } from './call-log.ts'
import { defineTool } from './define-tool.ts'

test('tells the calls that ran from the ones that were stopped or malformed', async () => {
  const server = await startScriptedModelServer({
    steps: [
      { toolCalls: [{ name: 'save', input: { id: 'a' } }] },
      { toolCalls: [{ name: 'erase', input: { id: 'b' } }] },
      { toolCalls: [{ name: 'save', input: { id: 7 } }] },
      { text: 'Finished.' },
    ],
  })
  const log = createCallLog()
  const id = { id: z.string() }
  const reply = await ask(
    {
      model: server.model,
      systemPrompt: 'You save and erase records.',
      tools: [
        defineTool('save', 'Save.', id, () => ({ ok: true })),
        defineTool('erase', 'Erase.', id, () => ({ ok: true })),
      ],
      plugins: [
        log.plugin,
        PermissionPlugin.create(
          new PermissionEngine([{ tool: 'erase', action: 'deny' }], { defaultAction: 'allow' }),
        ),
      ],
      maxIterations: 10,
    },
    'Go',
  )
  await server.close()
  assert.equal(reply.text, 'Finished.')
  assert.deepEqual(countByTool(log.attempted), { save: 2, erase: 1 })
  assert.deepEqual(log.completed, [{ tool: 'save', id: 'a' }])
})
