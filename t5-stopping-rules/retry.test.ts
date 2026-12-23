import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BookingService } from './booking-service.ts'
import { retryWhileBusy } from './retry.ts'

function bookerWithRetries(maxAttempts: number) {
  const service = new BookingService()
  return { service, book: retryWhileBusy((slot) => service.book(slot), maxAttempts) }
}

test('retries until the slot stops being busy', () => {
  const { service, book } = bookerWithRetries(6)
  const answer = book({ room: 'Cosmos', date: '2027-03-04', time: '09:00' })
  assert.ok(answer.ok)
  assert.equal(service.attempts, 6)
})

test('tells the agent to stop when the slot stays busy', () => {
  const { service, book } = bookerWithRetries(6)
  const answer = book({ room: 'Atlas', date: '2027-03-09', time: '10:00' })
  assert.ok(!answer.ok)
  assert.match(answer.error, /after 6 attempts by the harness.*do not retry/)
  assert.equal(service.attempts, 6)
})

test('does not retry an error that will not clear', () => {
  const { service, book } = bookerWithRetries(6)
  book({ room: 'Atlas', date: '2027-03-05', time: '11:00' })
  assert.equal(service.attempts, 1)
})
