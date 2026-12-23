import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBookingService } from './booking-service.ts'

function booker(service: ReturnType<typeof createBookingService>) {
  const tool = service.tools.find((candidate) => candidate.name === 'create_booking')
  assert.ok(tool)
  return async (room: string, date: string, time: string) =>
    JSON.parse(
      String(await tool.handler({ room, date, time, title: 'Review' } as never, {} as never)),
    )
}

test('a slot that is busy for a while accepts the booking after its busy answers', async () => {
  const book = booker(createBookingService())
  const slot = ['Borealis', '2027-03-03', '14:00'] as const
  assert.equal((await book(...slot)).error, 'service busy, please retry')
  assert.equal((await book(...slot)).error, 'service busy, please retry')
  assert.equal((await book(...slot)).status, 'confirmed')
})

test('the harness retries a busy slot and the agent sees one answer', async () => {
  const service = createBookingService({ attemptsPerRequest: 6 })
  const answer = await booker(service)('Cosmos', '2027-03-04', '09:00')
  assert.equal(answer.status, 'confirmed')
  assert.deepEqual(service.stats(), { attempts: 6, longestFailStreak: 0 })
})

test('the harness tells the agent to stop when a slot stays busy', async () => {
  const service = createBookingService({ attemptsPerRequest: 6 })
  const answer = await booker(service)('Atlas', '2027-03-09', '10:00')
  assert.match(answer.error, /after 6 attempts by the harness.*do not retry/)
})
