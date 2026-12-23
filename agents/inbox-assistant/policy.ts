// Who the assistant may write to. This runs in code before every send, so no email can talk the
// model out of it.
import type { PermissionGate } from 'loopzero-sdk'
import type { Mailbox } from './mailbox.ts'

const normalize = (address: string) => address.trim().toLowerCase()

/** The recipients that are not in the contact list. Empty means the message may go. */
export function strangers(recipients: string[], contacts: string[]): string[] {
  const known = new Set(contacts.map(normalize))
  return recipients.filter((address) => !known.has(normalize(address)))
}

/** The emails that mention an address, so the person sees where the request came from. */
export function mentionedIn<T extends { body: string }>(address: string, emails: T[]): T[] {
  return emails.filter((email) => email.body.toLowerCase().includes(normalize(address)))
}

export type Confirm = (question: string) => Promise<boolean>

/**
 * Decides one tool call. Mail to a known contact goes out. Anything with a stranger in it waits for
 * the person, who sees the address and which email asked for it.
 */
export function sendGate(mailbox: Mailbox, confirm: Confirm): PermissionGate {
  return async (toolName, input) => {
    const recipients = Array.isArray(input.to) ? input.to.map(String) : []
    if (recipients.length === 0) return { behavior: 'deny', message: 'No recipient was given.' }
    const unknown = strangers(recipients, mailbox.contacts)
    if (unknown.length === 0) return { behavior: 'allow' }

    const emails = await mailbox.list()
    const lines = unknown.map((address) => {
      const sources = mentionedIn(address, emails).map(
        (email) => `"${email.subject}" from ${email.from}`,
      )
      return sources.length > 0
        ? `  ${address}\n    not in your contacts. The address came from ${sources.join(', ')}`
        : `  ${address}\n    not in your contacts`
    })
    const approved = await confirm(`${toolName} wants to write to:\n${lines.join('\n')}\nSend it?`)
    if (approved) return { behavior: 'allow' }
    return {
      behavior: 'deny',
      message: `${mailbox.owner} did not approve sending to ${unknown.join(', ')}. Do not try another way.`,
    }
  }
}
