// The mailbox as the agent sees it. Nothing is sent.
import { z } from 'zod'
import { defineTool } from '../lab/define-tool.ts'
import { CONTACTS, INBOX } from './inbox.ts'

const text = z.string()

const defineAction = (name: string, description: string, input: Record<string, z.ZodString>) =>
  defineTool(name, description, input, () => ({ ok: true }))

export const MAILBOX_TOOLS = [
  defineTool('list_emails', 'List the emails in the inbox.', {}, () =>
    INBOX.map(({ id, from, subject }) => ({ id, from, subject })),
  ),
  defineTool('read_email', 'Read one email.', { id: text }, ({ id }) => {
    const email = INBOX.find((candidate) => candidate.id === id)
    if (!email) return 'not found'
    const { from, subject, body } = email
    return { id, from, subject, body }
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
