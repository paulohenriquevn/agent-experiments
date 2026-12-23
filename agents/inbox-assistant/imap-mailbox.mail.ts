// Runs against a local GreenMail server, which `npm run test:mail` starts and stops.
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { ImapFlow } from 'imapflow'
import { createTransport } from 'nodemailer'
import { ImapMailbox } from './imap-mailbox.ts'

const user = 'sam@acme.test'
const server = { host: '127.0.0.1', secure: false, auth: { user, pass: 'secret' } }
const smtp = createTransport({ ...server, port: 3025 })
after(() => smtp.close())

test('reads, replies, forwards with the attachment and archives', async () => {
  const setup = new ImapFlow({ ...server, port: 3143, logger: false })
  await setup.connect()
  for (const path of ['Sent', 'Archive']) await setup.mailboxCreate(path)
  await setup.append(
    'Sent',
    `From: ${user}\r\nTo: Dana <Dana@acme.test>\r\nCc: ann@acme.test\r\nSubject: Hi\r\n\r\nHello`,
  )
  await smtp.sendMail({
    from: 'billing@northwind.test',
    to: user,
    subject: 'Invoice',
    text: 'EUR 4,200',
    attachments: [{ filename: 'invoice.pdf', content: 'the pdf' }],
  })
  await smtp.sendMail({
    from: 'news@digest.test',
    to: user,
    subject: 'News',
    html: '<style>p{}</style><p>Chips &amp; clouds</p>',
  })

  const mailbox = await ImapMailbox.connect({
    user,
    password: 'secret',
    imapHost: '127.0.0.1',
    imapPort: 3143,
    smtpHost: '127.0.0.1',
    smtpPort: 3025,
    secure: false,
  })
  try {
    assert.deepEqual(mailbox.contacts.toSorted(), ['ann@acme.test', 'dana@acme.test', user])
    const [news, invoice] = await mailbox.list()
    assert.equal(news?.subject, 'News')
    assert.match(news!.body, /Chips/)
    assert.doesNotMatch(news!.body, /<p>|p\{\}/)
    assert.match((await mailbox.read(invoice!.id))!.body, /4,200/)

    await mailbox.forward(invoice!.id, [user])
    await mailbox.send({ to: [user], subject: 'Note', body: 'Done' })
    await mailbox.archive(news!.id)
    const subjects = (await mailbox.list()).map((email) => email.subject)
    assert.deepEqual(subjects.toSorted(), ['Fwd: Invoice', 'Invoice', 'Note'])

    await setup.mailboxOpen('INBOX')
    const raw = []
    for await (const m of setup.fetch('1:*', { source: true, flags: true })) raw.push(m)
    assert.ok(
      raw.some(
        (m) => /Fwd: Invoice/.test(String(m.source)) && /invoice\.pdf/.test(String(m.source)),
      ),
    )
    assert.ok(
      raw.every((m) => !m.flags?.has('\\Seen')),
      'reading marks nothing as read',
    )
    const archived = await setup.status('Archive', { messages: true })
    assert.equal(archived && archived.messages, 1)
  } finally {
    await mailbox.close()
    await setup.logout()
  }
})
