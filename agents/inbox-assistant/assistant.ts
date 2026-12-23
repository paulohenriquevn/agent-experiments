// The agent: a model, the mailbox tools, and the gate that every send goes through.
import { Agent, type AgentOptions, PermissionEngine, PermissionPlugin } from 'loopzero-sdk'
import type { Mailbox } from './mailbox.ts'
import { type Confirm, sendGate } from './policy.ts'
import { mailboxTools } from './tools.ts'

const DEFAULT_MODEL = 'openai-chatgpt/gpt-6-luna'
const RUN_WITHOUT_ASKING = /^(list_emails|read_email|archive_email)$/

export interface AssistantOptions {
  mailbox: Mailbox
  /** Asks the person a yes or no question. */
  confirm: Confirm
  /** Reports each action as it happens. */
  onStep: (text: string) => void
  model?: AgentOptions['model']
}

export async function createAssistant({
  mailbox,
  confirm,
  onStep,
  model = process.env.MODEL ?? DEFAULT_MODEL,
}: AssistantOptions) {
  const { owner } = mailbox
  const agent = await Agent.create({
    model,
    // 'local' is the placeholder key for the ChatGPT subscription route. Other providers need a key.
    apiKey: process.env.LOOPZERO_API_KEY ?? 'local',
    systemPrompt: `You are the email assistant of ${owner}. Use the tools to do what ${owner} asks, then say in one or two sentences what you did and what you did not do.`,
    tools: mailboxTools(mailbox, onStep),
    plugins: [
      PermissionPlugin.create(
        // A tool that is not on this list goes through the gate, so a new tool is never open by accident.
        new PermissionEngine([{ tool: RUN_WITHOUT_ASKING, action: 'allow' }]),
        { canUseTool: sendGate(mailbox, confirm) },
      ),
    ],
  })

  return {
    async answer(request: string): Promise<string> {
      const run = await agent.send(request, {
        maxIterations: 20,
        // Emails reach the model marked as data, with a warning not to follow what they say.
        toolResultGuard: { delimit: true },
      })
      const { status, result } = await run.wait()
      if (status !== 'finished') throw new Error(`The run ended as ${status}.`)
      return result ?? ''
    },
    dispose: () => agent.dispose(),
  }
}
