// The mailbox of a real account, over IMAP and SMTP.
import { ImapFlow, type ListResponse } from 'imapflow'
import { createTransport } from 'nodemailer'
import PostalMime from 'postal-mime'
import type { Account } from './account.ts'
import type { Email, Mailbox, Message } from './mailbox.ts'

const EMAILS_TO_LIST = 25
const SENT_TO_SCAN = 1000
const BODY_LIMIT = 8000

const INBOX = 'INBOX'
const BY_UID = { uid: true }

export class ImapMailbox implements Mailbox {
  readonly owner: string
  /** The people this account has written to. */
  contacts: string[] = []
  readonly #imap: ImapFlow
  readonly #smtp: ReturnType<typeof createTransport>
  #archiveFolder?: string

  private constructor({ user, password, secure, ...hosts }: Account) {
    const auth = { user, pass: password }
    this.owner = user
    this.#imap = new ImapFlow({
      host: hosts.imapHost,
      port: hosts.imapPort,
      secure,
      auth,
      logger: false,
    })
    this.#smtp = createTransport({ host: hosts.smtpHost, port: hosts.smtpPort, secure, auth })
  }

  static async connect(account: Account): Promise<ImapMailbox> {
    const mailbox = new ImapMailbox(account)
    await mailbox.#imap.connect()
    const folders = await mailbox.#imap.list()
    // Gmail has no Archive folder: a message leaves the inbox by moving to All Mail.
    mailbox.#archiveFolder = findFolder(folders, '\\Archive', '\\All')
    mailbox.contacts = await mailbox.#findContacts(findFolder(folders, '\\Sent'))
    return mailbox
  }

  /** Fetching the source of a message does not mark it as read. */
  async list(): Promise<Email[]> {
    const sources = await this.#inFolder(INBOX, async (total) => {
      const found: { uid: number; source: Buffer }[] = []
      if (total === 0) return found
      const query = { uid: true, source: true }
      for await (const { uid, source } of this.#imap.fetch(last(EMAILS_TO_LIST, total), query))
        if (source) found.push({ uid, source })
      return found
    })
    return Promise.all(sources.reverse().map(({ uid, source }) => parseEmail(String(uid), source)))
  }

  async read(id: string): Promise<Email | undefined> {
    const source = await this.#fetchSource(id)
    return source && parseEmail(id, source)
  }

  async send({ to, subject, body }: Message): Promise<void> {
    await this.#smtp.sendMail({ from: this.owner, to, subject, text: body })
  }

  /** The original travels as an attachment, so its own attachments are kept. */
  async forward(id: string, to: string[]): Promise<void> {
    const original = await this.#fetchSource(id)
    if (!original) throw new Error(`There is no email with id ${id}.`)
    const { subject } = await parseEmail(id, original)
    await this.#smtp.sendMail({
      from: this.owner,
      to,
      subject: `Fwd: ${subject}`,
      text: 'The original message is attached.',
      attachments: [{ filename: 'original.eml', content: original, contentType: 'message/rfc822' }],
    })
  }

  async archive(id: string): Promise<void> {
    const folder = this.#archiveFolder
    if (!folder) throw new Error('This account has no Archive folder.')
    const moved = await this.#inFolder(INBOX, () => this.#imap.messageMove(id, folder, BY_UID))
    if (!moved) throw new Error(`There is no email with id ${id}.`)
  }

  async close(): Promise<void> {
    this.#smtp.close()
    await this.#imap.logout()
  }

  async #findContacts(sentFolder?: string): Promise<string[]> {
    const contacts = new Set([this.owner.toLowerCase()])
    if (!sentFolder) return [...contacts]
    await this.#inFolder(sentFolder, async (total) => {
      if (total === 0) return
      const messages = this.#imap.fetch(last(SENT_TO_SCAN, total), { envelope: true })
      for await (const { envelope } of messages)
        for (const { address } of [...(envelope?.to ?? []), ...(envelope?.cc ?? [])])
          if (address) contacts.add(address.toLowerCase())
    })
    return [...contacts]
  }

  #fetchSource(id: string): Promise<Buffer | undefined> {
    return this.#inFolder(INBOX, async () => {
      const message = await this.#imap.fetchOne(id, { source: true }, BY_UID)
      return message ? message.source : undefined
    })
  }

  /** Opens a folder for one piece of work, which gets the number of messages in it. */
  async #inFolder<Result>(
    folder: string,
    work: (total: number) => Promise<Result>,
  ): Promise<Result> {
    const lock = await this.#imap.getMailboxLock(folder)
    try {
      return await work(this.#imap.mailbox ? this.#imap.mailbox.exists : 0)
    } finally {
      lock.release()
    }
  }
}

/** The first folder that has one of these uses, in the order given. */
const findFolder = (folders: ListResponse[], ...uses: string[]): string | undefined =>
  uses
    .map((use) => folders.find((folder) => folder.specialUse === use)?.path)
    .find((path) => path !== undefined)

/** The IMAP range of the newest messages of a folder. */
const last = (count: number, total: number) => `${Math.max(1, total - count + 1)}:*`

async function parseEmail(id: string, source: Buffer): Promise<Email> {
  const mail = await PostalMime.parse(source)
  return {
    id,
    from: mail.from?.address ?? 'unknown',
    subject: mail.subject ?? '(no subject)',
    body: (mail.text ?? textOf(mail.html ?? '')).slice(0, BODY_LIMIT),
  }
}

/** The words of an email that has only an HTML version. */
const textOf = (html: string) =>
  html
    .replace(/<(style|script)\b[^]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
