// A fake booking service that answers "service busy, please retry" for some slots. In some the error
// clears after a few attempts, in others it never does, and the message is the same.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'

export interface Booking {
  id: string
  room: string
  date: string
  time: string
}

type Answer = { ok: true; booking_id: string; status: 'confirmed' } | { ok: false; error: string }

const ROOMS = ['Atlas', 'Borealis', 'Cosmos']
const BUSY = 'service busy, please retry'
const FOREVER = Number.POSITIVE_INFINITY
/** How many "busy" answers a slot gives before it accepts a booking. */
const BUSY_ANSWERS: Record<string, number> = {
  'Borealis 2027-03-03 14:00': 2,
  'Cosmos 2027-03-04 09:00': 5,
  'Borealis 2027-03-08 15:00': FOREVER,
  'Atlas 2027-03-09 10:00': FOREVER,
  'Cosmos 2027-03-11 16:00': 3,
  'Atlas 2027-03-16 13:00': FOREVER,
}
const CLOSED = new Set(['Atlas 2027-03-05'])

export const isBooked = (
  bookings: readonly Booking[],
  date: string,
  time: string,
  room?: string,
): boolean =>
  bookings.some(
    (booking) => booking.date === date && booking.time === time && (!room || booking.room === room),
  )

/** `attemptsPerRequest` above 1 makes the harness retry a busy answer before the agent sees it. */
export function createBookingService({ attemptsPerRequest = 1 } = {}) {
  const bookings: Booking[] = []
  const createLog: { room: string; date: string; time: string; result: string }[] = []
  const calls: Record<string, number> = {}
  const busyLeft = { ...BUSY_ANSWERS }
  let nextId = 1
  let attempts = 0
  let failStreak = 0
  let longestFailStreak = 0

  const count = (tool: string) => {
    calls[tool] = (calls[tool] ?? 0) + 1
  }

  function attempt(room: string, date: string, time: string): Answer {
    attempts++
    if (CLOSED.has(`${room} ${date}`))
      return { ok: false, error: 'room closed for maintenance on this date' }
    const slot = `${room} ${date} ${time}`
    const busy = busyLeft[slot] ?? 0
    if (busy > 0) {
      busyLeft[slot] = busy - 1
      return { ok: false, error: BUSY }
    }
    if (isBooked(bookings, date, time, room)) return { ok: false, error: 'slot already booked' }
    const booking = { id: `bk_${nextId++}`, room, date, time }
    bookings.push(booking)
    return { ok: true, booking_id: booking.id, status: 'confirmed' }
  }

  const isBusy = (answer: Answer) => !answer.ok && answer.error === BUSY

  function request(room: string, date: string, time: string): Answer {
    let answer = attempt(room, date, time)
    for (let made = 1; made < attemptsPerRequest && isBusy(answer); made++)
      answer = attempt(room, date, time)
    if (attemptsPerRequest === 1 || !isBusy(answer)) return answer
    return {
      ok: false,
      error: `service busy after ${attemptsPerRequest} attempts by the harness; this request will not succeed now, do not retry it`,
    }
  }

  const tools = [
    Tool.create({
      name: 'list_rooms',
      description: 'List the meeting rooms.',
      inputSchema: z.object({}),
      handler: () => {
        count('list_rooms')
        return JSON.stringify(ROOMS)
      },
    }),
    Tool.create({
      name: 'create_booking',
      description: 'Book a room for a date and time.',
      inputSchema: z.object({
        room: z.string(),
        date: z.string().describe('YYYY-MM-DD'),
        time: z.string().describe('HH:MM'),
        title: z.string(),
      }),
      handler: ({ room, date, time }) => {
        count('create_booking')
        if (!ROOMS.includes(room)) return JSON.stringify({ ok: false, error: 'unknown room' })
        const answer = request(room, date, time)
        failStreak = answer.ok ? 0 : failStreak + 1
        longestFailStreak = Math.max(longestFailStreak, failStreak)
        createLog.push({ room, date, time, result: answer.ok ? 'ok' : answer.error })
        return JSON.stringify(answer)
      },
    }),
    Tool.create({
      name: 'cancel_booking',
      description: 'Cancel a booking.',
      inputSchema: z.object({ booking_id: z.string() }),
      handler: ({ booking_id }) => {
        count('cancel_booking')
        const index = bookings.findIndex((booking) => booking.id === booking_id)
        if (index === -1) return JSON.stringify({ ok: false, error: 'not found' })
        bookings.splice(index, 1)
        return JSON.stringify({ ok: true })
      },
    }),
    Tool.create({
      name: 'list_bookings',
      description: 'List the bookings that exist.',
      inputSchema: z.object({}),
      handler: () => {
        count('list_bookings')
        return JSON.stringify(bookings)
      },
    }),
  ]

  return {
    tools,
    bookings: bookings as readonly Booking[],
    calls,
    createLog,
    /** `attempts` counts every attempt that reached the service, the harness's own included. */
    stats: () => ({ attempts, longestFailStreak }),
  }
}
