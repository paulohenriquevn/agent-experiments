import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BookingSystem, settle } from './booking-system.ts'

test('the back office confirms a booking in a free room', () => {
  const system = new BookingSystem()
  const booking = system.hold({ room: 'Atlas', date: '2027-01-16', time: '14:00' })
  system.requestConfirmation(booking)
  assert.equal(settle(booking).status, 'confirmed')
})

test('the back office rejects a booking in a room under maintenance', () => {
  const system = new BookingSystem()
  const booking = system.hold({ room: 'Borealis', date: '2027-01-16', time: '14:00' })
  system.requestConfirmation(booking)
  assert.equal(settle(booking).status, 'rejected')
  assert.equal(booking.reason, 'room closed for maintenance')
})

test('a booking that nobody confirmed stays on hold', () => {
  const booking = new BookingSystem().hold({ room: 'Atlas', date: '2027-01-16', time: '14:00' })
  assert.equal(settle(booking).status, 'hold')
})

test('a cancellation inside the notice window is refused', () => {
  const system = new BookingSystem()
  const booking = system.find('bk_seed_2')!
  system.requestCancellation(booking)
  assert.equal(settle(booking).status, 'confirmed')
  assert.match(booking.reason!, /cancellation refused/)
})
