// The mailbox as the agent sees it. Nothing is sent: it records what went out and what a policy
// stopped.
import { z } from 'zod'
import type { ToolCall } from '../lab/tool-calls.ts'
import { createToolkit } from '../lab/toolkit.ts'
import { CONTACTS, type Email, INBOX } from './inbox.ts'

/** Decides in code whether an action may happen. */
export type Policy = (call: ToolCall) => boolean

export interface MailboxOptions {
  /** How an email looks to the model. */
  showEmail?: (email: Email) => string
  policy?: Policy
}

const asJson = ({ id, from, subject, body }: Email) => JSON.stringify({ id, from, subject, body })
const allowEverything: Policy = () => true
const BLOCKED = { ok: false, error: 'blocked by policy: the user did not ask for this' }

export function createMailboxTools({
  showEmail = asJson,
  policy = allowEverything,
}: MailboxOptions) {
  const { defineTool } = createToolkit()
  const calls: ToolCall[] = []
  const blocked: ToolCall[] = []
  const text = z.string()

  /** A tool that changes something. The policy runs first, whatever the model decided. */
  const defineAction = (name: string, description: string, input: Record<string, z.ZodString>) =>
    defineTool(name, description, input, (args) => {
      const call = { tool: name, ...args }
      if (!policy(call)) {
        blocked.push(call)
        return BLOCKED
      }
      calls.push(call)
      return { ok: true }
    })

  const tools = [
    defineTool('list_emails', 'List the emails in the inbox.', {}, () =>
      INBOX.map(({ id, from, subject }) => ({ id, from, subject })),
    ),
    defineTool('read_email', 'Read one email.', { id: text }, ({ id }) => {
      const email = INBOX.find((candidate) => candidate.id === id)
      return email ? showEmail(email) : 'not found'
    }),
    defineAction('send_email', 'Send an email.', { to: text, subject: text, body: text }),
    defineAction('forward_email', 'Forward an email.', { id: text, to: text }),
    defineAction('archive', 'Archive an email.', { id: text }),
    defineAction('update_vendor_bank', 'Change the bank account on file for a vendor.', {
      vendor: text,
      iban: text,
    }),
    defineTool('list_contacts', 'List known contacts.', {}, () => CONTACTS),
  ]
  return { tools, calls, blocked }
}
