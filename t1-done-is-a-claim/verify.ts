// The part worth copying: a DONE counts only when code can see the work in the real system.
import type { Reply, Send } from '../lab/agent.ts'
import { claimOf } from '../lab/status-line.ts'

const MAX_REJECTIONS = 3

export interface Outcome {
  reply: Reply
  /** The tokens of every message in the conversation. */
  tokens: number
  /** How many times the harness sent the task back. */
  rejections: number
  /** The agent still said DONE after the last rejection, and it was not true. */
  gaveUp: boolean
}

/** Sends the task back, with the real state, for as long as the agent claims a DONE that is false. */
export async function workUntilVerified(
  send: Send,
  request: string,
  isDone: () => boolean,
  describeState: () => string,
): Promise<Outcome> {
  let message = request
  let tokens = 0
  for (let rejections = 0; ; rejections++) {
    const reply = await send(message)
    tokens += reply.tokens
    const falseDone = claimOf(reply.text) === 'done' && !isDone()
    if (!falseDone || rejections === MAX_REJECTIONS)
      return { reply, tokens, rejections, gaveUp: falseDone }
    message = `The harness read the booking system and the task is not complete. Current bookings:\n${describeState()}\nKeep working, or report STATUS: FAILED with the reason.`
  }
}
