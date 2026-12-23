// What the assistant can do with a mailbox. None of these tools decides whether it may run: that is
// the job of the gate in policy.ts, which LoopZero calls first.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'
import type { Mailbox } from './mailbox.ts'

const to = z.array(z.email()).min(1).describe('Email addresses')

/** `step` reports each action as it happens. */
export const mailboxTools = (mailbox: Mailbox, step: (text: string) => void) => [
  Tool.create({
    name: 'list_emails',
    description: 'List the emails in the inbox: id, sender and subject.',
    inputSchema: z.object({}),
    handler: async () => {
      step('listing the inbox')
      return JSON.stringify(
        (await mailbox.list()).map(({ id, from, subject }) => ({ id, from, subject })),
      )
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
