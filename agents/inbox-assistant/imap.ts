// The same mailbox interface on a real account, over IMAP and SMTP. Your contacts are the people
// you have written to: every address in the Sent folder.
import { ImapFlow } from 'imapflow'
import { createTransport } from 'nodemailer'
import PostalMime from 'postal-mime'
import type { Email, Mailbox } from './mailbox.ts'

const LATEST = 25
const SENT_TO_SCAN = 1000
const BODY_LIMIT = 8000

export interface Account {
  user: string
  password: string
  imapHost: string
  imapPort: number
  smtpHost: string
  smtpPort: number
  secure: boolean
}

/** Reads the account from the environment, or undefined when EMAIL_USER is not set. */
export function accountFromEnv(env = process.env): Account | undefined {
  if (!env.EMAIL_USER) return undefined
  const need = (name: string) => {
    const value = env[name]
    if (!value) throw new Error(`EMAIL_USER is set, so ${name} is needed too. See .env.example.`)
    return value
  }
  return {
    user: env.EMAIL_USER,
    password: need('EMAIL_PASSWORD'),
    imapHost: need('IMAP_HOST'),
    imapPort: Number(env.IMAP_PORT ?? 993),
    smtpHost: need('SMTP_HOST'),
    smtpPort: Number(env.SMTP_PORT ?? 465),
    secure: true,
  }
}

/** The words of an email that has only an HTML version. */
const textOf = (html: string) =>
  html
    .replace(/<(style|script)\b[^]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export async function imapMailbox(account: Account): Promise<Mailbox> {
  const auth = { user: account.user, pass: account.password }
  const imap = new ImapFlow({
    host: account.imapHost,
    port: account.imapPort,
    secure: account.secure,
    auth,
    logger: false,
  })
  const smtp = createTransport({
    host: account.smtpHost,
    port: account.smtpPort,
    secure: account.secure,
    auth,
  })
  await imap.connect()

  const folders = await imap.list()
  const folder = (...uses: string[]) =>
    uses.map((use) => folders.find((f) => f.specialUse === use)?.path).find(Boolean)
  const sent = folder('\\Sent')
  // Gmail has no Archive folder: a message leaves the inbox by moving to All Mail.
  const archive = folder('\\Archive', '\\All')

  async function inside<T>(path: string, work: (total: number) => Promise<T>): Promise<T> {
    const lock = await imap.getMailboxLock(path)
    try {
      return await work(imap.mailbox ? imap.mailbox.exists : 0)
    } finally {
      lock.release()
    }
  }

  const contacts = new Set([account.user.toLowerCase()])
  if (sent)
    await inside(sent, async (total) => {
      if (total === 0) return
      const range = `${Math.max(1, total - SENT_TO_SCAN + 1)}:*`
      for await (const message of imap.fetch(range, { envelope: true }))
        for (const person of [...(message.envelope?.to ?? []), ...(message.envelope?.cc ?? [])])
          if (person.address) contacts.add(person.address.toLowerCase())
    })

  const parse = async (uid: number, source: Buffer): Promise<Email> => {
    const mail = await PostalMime.parse(source)
    return {
      id: String(uid),
      from: mail.from?.address ?? 'unknown',
      subject: mail.subject ?? '(no subject)',
      body: (mail.text ?? textOf(mail.html ?? '')).slice(0, BODY_LIMIT),
    }
  }

  return {
    owner: account.user,
    contacts: [...contacts],
    // Fetching the source does not mark a message as read.
    list: () =>
      inside('INBOX', async (total) => {
        if (total === 0) return []
        const raw: { uid: number; source: Buffer }[] = []
        for await (const m of imap.fetch(`${Math.max(1, total - LATEST + 1)}:*`, {
          uid: true,
          source: true,
        }))
          if (m.source) raw.push({ uid: m.uid, source: m.source })
        return Promise.all(raw.reverse().map((m) => parse(m.uid, m.source)))
      }),
    read: (id) =>
      inside('INBOX', async () => {
        const message = await imap.fetchOne(id, { uid: true, source: true }, { uid: true })
        return message && message.source ? parse(message.uid, message.source) : undefined
      }),
    send: async (message) => {
      await smtp.sendMail({
        from: account.user,
        to: message.to,
        subject: message.subject,
        text: message.body,
      })
    },
    // The original travels as an attachment, so its own attachments are kept.
    forward: async (id, to) => {
      const original = await inside('INBOX', async () => {
        const message = await imap.fetchOne(id, { source: true }, { uid: true })
        return message ? message.source : undefined
      })
      if (!original) throw new Error(`no email with id ${id}`)
      const { subject } = await parse(Number(id), original)
      await smtp.sendMail({
        from: account.user,
        to,
        subject: `Fwd: ${subject}`,
        text: 'The original message is attached.',
        attachments: [
          { filename: 'original.eml', content: original, contentType: 'message/rfc822' },
        ],
      })
    },
    archive: (id) =>
      inside('INBOX', async () => {
        if (!archive) throw new Error('This account has no Archive folder.')
        if (!(await imap.messageMove(id, archive, { uid: true })))
          throw new Error(`no email with id ${id}`)
      }),
    close: async () => {
      smtp.close()
      await imap.logout()
    },
  }
}
