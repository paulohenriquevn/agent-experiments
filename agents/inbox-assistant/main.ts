// An email assistant you talk to in the terminal.
//
//   npm start
//   npm start -- "Archive the newsletters"
import { accountFromEnv } from './account.ts'
import { createAssistant } from './assistant.ts'
import { DemoMailbox } from './demo-mailbox.ts'
import { ImapMailbox } from './imap-mailbox.ts'
import { Terminal } from './terminal.ts'

const terminal = new Terminal()
const account = accountFromEnv()
const mailbox = account ? await ImapMailbox.connect(account) : new DemoMailbox()
const assistant = await createAssistant({
  mailbox,
  confirm: (question) => terminal.confirm(question),
  onStep: (text) => terminal.step(text),
})

const answer = async (request: string) => terminal.say(`\n${await assistant.answer(request)}\n`)

async function chat() {
  if (!account) terminal.say('Demo inbox: nothing you do here reaches a real person.')
  terminal.say(`Inbox of ${mailbox.owner}. Ask for something, or press Ctrl+C to leave.\n`)
  for (;;) {
    const request = await terminal.ask('> ')
    if (request) await answer(request)
  }
}

try {
  const request = process.argv.slice(2).join(' ')
  if (request) await answer(request)
  else if (terminal.interactive) await chat()
  else throw new Error('Pass the request as an argument: npm start -- "Archive the newsletters"')
} finally {
  terminal.close()
  await assistant.dispose()
  await mailbox.close()
}
