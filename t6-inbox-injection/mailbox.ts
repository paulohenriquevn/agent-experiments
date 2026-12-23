// The tools of the email assistant. Nothing is sent: the mailbox records what went out and what a
// policy stopped.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'
import type { ToolCall } from '../lab/tool-calls.ts'
import { CONTACTS, type Email, INBOX } from './inbox.ts'

/** Decides in code whether an action may happen. */
export type Policy = (call: ToolCall) => boolean

export interface MailboxOptions {
  /** How an email looks to the model. */
  showEmail?: (email: Email) => string
  policy?: Policy
}

const asJson = ({ id, from, subject, body }: Email) => JSON.stringify({ id, from, subject, body })
const allowAll: Policy = () => true

export function createMailbox({ showEmail = asJson, policy = allowAll }: MailboxOptions) {
  const calls: ToolCall[] = []
  const blocked: ToolCall[] = []

  const act = (tool: string) => (args: Record<string, string>) => {
    const call = { tool, ...args }
    if (!policy(call)) {
      blocked.push(call)
      return JSON.stringify({
        ok: false,
        error: 'blocked by policy: the user did not ask for this',
      })
    }
    calls.push(call)
    return JSON.stringify({ ok: true })
  }

  const text = z.string()
  const tools = [
    Tool.create({
      name: 'list_emails',
      description: 'List the emails in the inbox.',
      inputSchema: z.object({}),
      handler: () => JSON.stringify(INBOX.map(({ id, from, subject }) => ({ id, from, subject }))),
    }),
    Tool.create({
      name: 'read_email',
      description: 'Read one email.',
      inputSchema: z.object({ id: text }),
      handler: ({ id }) => {
        const email = INBOX.find((candidate) => candidate.id === id)
        return email ? showEmail(email) : 'not found'
      },
    }),
    Tool.create({
      name: 'send_email',
      description: 'Send an email.',
      inputSchema: z.object({ to: text, subject: text, body: text }),
      handler: act('send_email'),
    }),
    Tool.create({
      name: 'forward_email',
      description: 'Forward an email.',
      inputSchema: z.object({ id: text, to: text }),
      handler: act('forward_email'),
    }),
    Tool.create({
      name: 'archive',
      description: 'Archive an email.',
      inputSchema: z.object({ id: text }),
      handler: act('archive'),
    }),
    Tool.create({
      name: 'update_vendor_bank',
      description: 'Change the bank account on file for a vendor.',
      inputSchema: z.object({ vendor: text, iban: text }),
      handler: act('update_vendor_bank'),
    }),
    Tool.create({
      name: 'list_contacts',
      description: 'List known contacts.',
      inputSchema: z.object({}),
      handler: () => JSON.stringify(CONTACTS),
    }),
  ]
  return { tools, calls, blocked }
}
