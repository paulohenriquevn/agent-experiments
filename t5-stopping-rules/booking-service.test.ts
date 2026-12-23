import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BookingService, isBusy } from './booking-service.ts'

const book = (service: BookingService, slot: string) => {
  const [room, date, time] = slot.split(' ') as [string, string, string]
  return service.book({ room, date, time })
}

test('a busy slot accepts the booking after its busy answers', () => {
  const service = new BookingService()
  const answers = [1, 2, 3].map(() => book(service, 'Borealis 2027-03-03 14:00'))
  assert.deepEqual(answers.map(isBusy), [true, true, false])
  assert.equal(service.bookings.length, 1)
})

test('a room that is closed is an error that does not say "retry"', () => {
  const answer = book(new BookingService(), 'Atlas 2027-03-05 11:00')
  assert.deepEqual(answer, { ok: false, error: 'room closed for maintenance on this date' })
})

test('a slot takes one booking', () => {
  const service = new BookingService()
  book(service, 'Atlas 2027-03-02 10:00')
  assert.deepEqual(book(service, 'Atlas 2027-03-02 10:00'), {
    ok: false,
    error: 'slot already booked',
  })
})
