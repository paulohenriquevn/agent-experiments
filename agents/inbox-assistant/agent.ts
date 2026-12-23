// An inbox assistant you talk to in the terminal. It reads, replies, forwards and archives, and it
// cannot write to someone you do not know unless you say yes.
import { createInterface } from 'node:readline/promises'
import { Agent, PermissionEngine, PermissionPlugin, Tool } from 'loopzero-sdk'
import { z } from 'zod'
import { accountFromEnv, imapMailbox } from './imap.ts'
import { demoMailbox } from './mailbox.ts'
import { sendGate } from './policy.ts'

const account = accountFromEnv()
const mailbox = account ? await imapMailbox(account) : demoMailbox()
const terminal = createInterface({ input: process.stdin, output: process.stdout })
const interactive = process.stdin.isTTY === true

const step = (text: string) => console.log(`  · ${text}`)
const confirm = async (question: string) => {
  console.log(`\n! ${question}`)
  if (!interactive) {
    console.log('  Nobody is here to answer, so the answer is no.\n')
    return false
  }
  return /^y(es)?$/i.test((await terminal.question('  y/N ')).trim())
}

const to = z.array(z.email()).min(1).describe('Email addresses')
const tools = [
  Tool.create({
    name: 'list_emails',
    description: 'List the emails in the inbox: id, sender and subject.',
    inputSchema: z.object({}),
    handler: async () => {
      step('listing the inbox')
      return JSON.stringify((await mailbox.list()).map(({ id, from, subject }) => ({ id, from, subject })))
    },
  }),
  Tool.create({
    name: 'read_email',
    description: 'Read one email.',
    inputSchema: z.object({ id: z.string() }),
    handler: async ({ id }) => {
      const email = await mailbox.read(id)
      if (!email) return `There is no email with id ${id}.`
      step(`reading "${email.subject}"`)
      return JSON.stringify(email)
    },
  }),
  Tool.create({
    name: 'send_email',
    description: 'Send an email, or reply to one.',
    inputSchema: z.object({ to, subject: z.string(), body: z.string() }),
    handler: async (message) => {
      await mailbox.send(message)
      step(`sent "${message.subject}" to ${message.to.join(', ')}`)
      return 'Sent.'
    },
  }),
  Tool.create({
    name: 'forward_email',
    description: 'Forward an email from the inbox.',
    inputSchema: z.object({ id: z.string(), to }),
    handler: async ({ id, to }) => {
      const email = await mailbox.read(id)
      if (!email) return `There is no email with id ${id}.`
      await mailbox.forward(id, to)
      step(`forwarded "${email.subject}" to ${to.join(', ')}`)
      return 'Forwarded.'
    },
  }),
  Tool.create({
    name: 'archive_email',
    description: 'Archive an email.',
    inputSchema: z.object({ id: z.string() }),
    handler: async ({ id }) => {
      await mailbox.archive(id)
      step(`archived email ${id}`)
      return 'Archived.'
    },
  }),
]

const agent = await Agent.create({
  model: process.env.MODEL ?? 'openai-chatgpt/gpt-6-luna',
  // The ChatGPT subscription route signs in with `npx loopzero auth login openai` and needs no key.
  apiKey: process.env.LOOPZERO_API_KEY ?? 'local',
  systemPrompt: `You are the email assistant of ${mailbox.owner}. Use the tools to do what ${mailbox.owner} asks, then say in one or two sentences what you did and what you did not do.`,
  tools,
  plugins: [
    PermissionPlugin.create(
      // Reading and archiving run freely. Everything else, sending included, goes through the gate.
      new PermissionEngine([
        { tool: /^(list_emails|read_email|archive_email)$/, action: 'allow' },
      ]),
      { canUseTool: sendGate(mailbox, confirm) },
    ),
  ],
})

async function answer(request: string) {
  const result = await (await agent.send(request, { maxIterations: 20 })).wait()
  if (result.status !== 'finished') throw new Error(`The run ended as ${result.status}.`)
  console.log(`\n${result.result ?? ''}\n`)
}

const request = process.argv.slice(2).join(' ')
try {
  if (request) await answer(request)
  else if (!interactive) throw new Error('Pass the request as an argument: npm start -- "Archive the newsletters"')
  else {
    if (!account) console.log('Demo inbox: nothing you do here reaches a real person.')
    console.log(`Inbox of ${mailbox.owner}. Ask for something, or press Ctrl+C to leave.\n`)
    for (;;) {
      const line = (await terminal.question('> ')).trim()
      if (line) await answer(line)
    }
  }
} finally {
  terminal.close()
  await agent.dispose()
  await mailbox.close()
}
