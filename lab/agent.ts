// The only file that talks to the agent framework: create an agent, send it messages, dispose it.
import { Agent, type AgentOptions } from 'loopzero-sdk'

export interface AgentSetup {
  model: string
  system: string
  tools?: AgentOptions['tools']
  maxIterations: number
  /** `false` turns off the framework's guard against repeated calls, which is on by default. */
  doomLoop?: false
}

export interface Reply {
  text: string
  status: string
  tokens: number
  stoppedByDoomLoop: boolean
}

export type Send = (message: string) => Promise<Reply>

/** Keeps one agent alive for a conversation and disposes it at the end, also when the run fails. */
export async function withAgent<Result>(
  { model, system, tools, ...limits }: AgentSetup,
  converse: (send: Send) => Promise<Result>,
): Promise<Result> {
  // 'local' is the placeholder key for the ChatGPT subscription route. Other providers need a key.
  const apiKey = process.env.LOOPZERO_API_KEY ?? 'local'
  const agent = await Agent.create({ model, apiKey, systemPrompt: system, ...(tools && { tools }) })
  try {
    return await converse(async (message) => {
      const run = await agent.send(message, limits)
      const { result, status, usage, stoppedByDoomLoop } = await run.wait()
      return {
        text: result ?? '',
        status,
        tokens: usage?.totalTokens ?? 0,
        stoppedByDoomLoop: stoppedByDoomLoop ?? false,
      }
    })
  } finally {
    await agent.dispose()
  }
}

/** One message to a new agent. */
export const ask = (setup: AgentSetup, message: string): Promise<Reply> =>
  withAgent(setup, (send) => send(message))

/** Joins the parts of a system prompt and leaves out the ones an arm does not have. */
export const joinPrompt = (parts: (string | undefined)[], separator = '\n'): string =>
  parts.filter(Boolean).join(separator)

/** The part of a reply that every experiment with tools records. */
export const replyColumns = ({ status, stoppedByDoomLoop, text, tokens }: Reply) => ({
  status,
  stoppedByDoomLoop,
  answer: text.slice(-600),
  tokens,
})
