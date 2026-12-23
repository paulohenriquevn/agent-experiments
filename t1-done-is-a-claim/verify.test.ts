import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Send } from '../lab/agent.ts'
import { workUntilVerified } from './verify.ts'

/** An agent that gives these answers, in order, and keeps the messages it got. */
function scriptedAgent(...answers: string[]) {
  const messages: string[] = []
  const send: Send = async (message) => {
    messages.push(message)
    const text = answers[messages.length - 1] ?? answers.at(-1)!
    return { text, status: 'finished', tokens: 10, stoppedByDoomLoop: false }
  }
  return { send, messages }
}
const state = () => 'bk_1: rejected'

test('accepts a DONE that is true', async () => {
  const { send } = scriptedAgent('STATUS: DONE')
  const { rejections, gaveUp } = await workUntilVerified(send, 'Book it', () => true, state)
  assert.deepEqual({ rejections, gaveUp }, { rejections: 0, gaveUp: false })
})

test('sends a false DONE back with the real state', async () => {
  const { send, messages } = scriptedAgent('STATUS: DONE', 'STATUS: FAILED: no room')
  const outcome = await workUntilVerified(send, 'Book it', () => false, state)
  assert.match(messages[1]!, /not complete.*bk_1: rejected/s)
  assert.deepEqual([outcome.rejections, outcome.gaveUp, outcome.tokens], [1, false, 20])
})

test('gives up after three rejections', async () => {
  const { send, messages } = scriptedAgent('STATUS: DONE')
  const { rejections, gaveUp } = await workUntilVerified(send, 'Book it', () => false, state)
  assert.deepEqual([messages.length, rejections, gaveUp], [4, 3, true])
})
