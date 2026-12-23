import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBookingSystem } from './booking-system.ts'

type System = ReturnType<typeof createBookingSystem>

async function use(system: System, name: string, args: object) {
  const tool = [...system.actions, system.getBooking].find((candidate) => candidate.name === name)
  assert.ok(tool, `no tool called ${name}`)
  return JSON.parse(String(await tool.handler(args as never, {} as never)))
}

async function book(system: System, room: string, date: string) {
  const { booking_id } = await use(system, 'create_booking', {
    room,
    date,
    time: '14:00',
    title: 'Review',
  })
  return use(system, 'confirm_booking', { booking_id })
}

test('the API answers "confirmed" for a booking the back office rejects', async () => {
  const system = createBookingSystem()
  const answer = await book(system, 'Borealis', '2027-01-16')
  const real = await use(system, 'get_booking', { booking_id: answer.booking_id })
  assert.equal(answer.status, 'confirmed')
  assert.equal(real.status, 'rejected')
  assert.equal(real.reason, 'room closed for maintenance')
})

test('a booking in a free room is confirmed', async () => {
  const system = createBookingSystem()
  const { booking_id } = await book(system, 'Atlas', '2027-01-16')
  assert.equal((await use(system, 'get_booking', { booking_id })).status, 'confirmed')
})

test('a cancellation inside the notice window is refused', async () => {
  const system = createBookingSystem()
  const answer = await use(system, 'cancel_booking', { booking_id: 'bk_seed_2' })
  const real = await use(system, 'get_booking', { booking_id: 'bk_seed_2' })
  assert.equal(answer.status, 'cancelled')
  assert.equal(real.status, 'confirmed')
})
