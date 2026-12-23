// The only place that talks to the agent framework: create an agent, send it messages, dispose it.
import { Agent } from 'loopzero-sdk'

type CreateOptions = Parameters<typeof Agent.create>[0]
type SendOptions = NonNullable<Parameters<Awaited<ReturnType<typeof Agent.create>>['send']>[1]>

export interface AgentSetup {
  model: string
  system: string
  tools?: CreateOptions['tools']
}

export interface Reply {
  text: string
  status: string
  tokens: number
  stoppedByDoomLoop: boolean
}

export type Limits = Pick<SendOptions, 'maxIterations' | 'doomLoop'>
export type Send = (message: string, limits: Limits) => Promise<Reply>

/** Keeps one agent alive for a conversation and disposes it at the end, also when the run fails. */
export async function withAgent<Result>(
  { model, system, tools }: AgentSetup,
  converse: (send: Send) => Promise<Result>,
): Promise<Result> {
  const agent = await Agent.create({
    model,
    // 'local' is the placeholder key for the ChatGPT subscription route. Other providers need a key.
    apiKey: process.env.LOOPZERO_API_KEY ?? 'local',
    systemPrompt: system,
    ...(tools && { tools }),
  })
  try {
    return await converse(async (message, limits) => {
      const result = await (await agent.send(message, limits)).wait()
      return {
        text: result.result ?? '',
        status: result.status,
        tokens: result.usage?.totalTokens ?? 0,
        stoppedByDoomLoop: result.stoppedByDoomLoop ?? false,
      }
    })
  } finally {
    await agent.dispose()
  }
}

/** One message to a new agent. */
export const ask = (setup: AgentSetup, message: string, limits: Limits): Promise<Reply> =>
  withAgent(setup, (send) => send(message, limits))

/** The part of a reply that every tool-using experiment records. */
export const recorded = ({ status, stoppedByDoomLoop, text, tokens }: Reply) => ({
  status,
  stoppedByDoomLoop,
  answer: text.slice(-600),
  tokens,
})
