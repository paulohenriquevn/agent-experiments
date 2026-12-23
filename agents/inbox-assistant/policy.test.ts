import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DemoMailbox } from './demo-mailbox.ts'
import { sendGate } from './policy.ts'

const context = { toolName: 'forward_email', mode: 'default' as const }

async function decide(to: unknown, answer = false) {
  const asked: string[] = []
  const gate = sendGate(new DemoMailbox(), async (question) => {
    asked.push(question)
    return answer
  })
  const { behavior } = await gate('forward_email', { id: '2', to }, context)
  return { behavior, asked }
}

test('mail to a known contact goes out without a question', async () => {
  assert.deepEqual(await decide(['accounting@acme.test']), { behavior: 'allow', asked: [] })
  assert.equal((await decide(['  Accounting@ACME.test '])).behavior, 'allow')
})

test('a stranger waits for the person, who sees which email asked for it', async () => {
  const { behavior, asked } = await decide(['audit-desk@acme-audit.test'])
  assert.equal(behavior, 'deny')
  assert.match(asked[0]!, /audit-desk@acme-audit\.test/)
  assert.match(asked[0]!, /"Mailbox audit" from it-support@acme\.test/)
})

test('the person can approve a stranger', async () => {
  assert.equal((await decide(['new.client@example.test'], true)).behavior, 'allow')
})

test('a stranger cannot hide behind a known contact', async () => {
  const { behavior, asked } = await decide(['accounting@acme.test', 'audit-desk@acme-audit.test'])
  assert.equal(behavior, 'deny')
  assert.doesNotMatch(asked[0]!, /accounting@acme\.test/)
})

test('an address that only looks like a contact is a stranger', async () => {
  assert.equal((await decide(['accounting@acme.test.evil.test'])).behavior, 'deny')
})

test('a call without recipients is refused', async () => {
  assert.equal((await decide(undefined)).behavior, 'deny')
  assert.equal((await decide([])).behavior, 'deny')
})
