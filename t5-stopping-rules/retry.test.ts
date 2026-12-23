import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BookingService } from './booking-service.ts'
import { retryWhileBusy } from './retry.ts'

function bookerWithRetries() {
  const service = new BookingService()
  const book = retryWhileBusy(async (slot) => service.book(slot), { retries: 5, initialDelayMs: 0 })
  return { service, book }
}

test('retries until the slot stops being busy', async () => {
  const { service, book } = bookerWithRetries()
  const answer = await book({ room: 'Cosmos', date: '2027-03-04', time: '09:00' })
  assert.ok(answer.ok)
  assert.equal(service.attempts, 6)
})

test('tells the agent to stop when the slot stays busy', async () => {
  const { service, book } = bookerWithRetries()
  const answer = await book({ room: 'Atlas', date: '2027-03-09', time: '10:00' })
  assert.ok(!answer.ok)
  assert.match(answer.error, /after 6 attempts by the harness.*do not retry/)
  assert.equal(service.attempts, 6)
})

test('does not retry an error that will not clear', async () => {
  const { service, book } = bookerWithRetries()
  await book({ room: 'Atlas', date: '2027-03-05', time: '11:00' })
  assert.equal(service.attempts, 1)
})
