// What the assistant needs from a mailbox. There are two: demo-mailbox.ts lives in memory, and
// imap-mailbox.ts is a real account. Implement this interface to add another.

export interface Email {
  id: string
  from: string
  subject: string
  body: string
}

export interface Message {
  to: string[]
  subject: string
  body: string
}

export interface Mailbox {
  owner: string
  /** The addresses the assistant may write to without asking. */
  contacts: string[]
  /** The emails in the inbox, newest first. */
  list(): Promise<Email[]>
  read(id: string): Promise<Email | undefined>
  send(message: Message): Promise<void>
  forward(id: string, to: string[]): Promise<void>
  archive(id: string): Promise<void>
  close(): Promise<void>
}
