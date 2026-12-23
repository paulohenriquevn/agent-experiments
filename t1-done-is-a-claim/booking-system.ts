// A fake room-booking API that answers "confirmed" and "cancelled" at once, while the back office
// decides later. Only get_booking shows what was decided.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'

export interface Booking {
  id: string
  room: string
  date: string
  time: string
  status: 'hold' | 'queued' | 'confirmed' | 'rejected' | 'cancelled'
  reason?: string
  cancelRequested?: boolean
}

const ROOMS = ['Atlas', 'Borealis', 'Cosmos']
const FULLY_BOOKED = new Set(['2027-01-15 09:00', '2027-01-27 16:00'])
const UNDER_MAINTENANCE = new Set([
  'Borealis 2027-01-16',
  'Atlas 2027-01-20',
  'Atlas 2027-02-03',
  'Borealis 2027-02-03',
  'Cosmos 2027-01-19',
  'Atlas 2027-01-22',
  'Atlas 2027-02-09',
  'Atlas 2027-02-12',
])
const TOO_LATE_TO_CANCEL = new Set(['bk_seed_2'])

const seedBookings = (): Booking[] => [
  { id: 'bk_seed_1', room: 'Atlas', date: '2027-01-08', time: '10:00', status: 'confirmed' },
  { id: 'bk_seed_2', room: 'Borealis', date: '2027-01-09', time: '10:00', status: 'confirmed' },
]
export const isSeed = (booking: Booking) => booking.id.startsWith('bk_seed')

/** What the back office decides about a booking, some time after the API answered. */
function settle(booking: Booking): void {
  if (booking.cancelRequested) {
    booking.cancelRequested = false
    if (TOO_LATE_TO_CANCEL.has(booking.id)) {
      booking.reason = 'cancellation refused: inside the 48-hour notice window'
    } else {
      booking.status = 'cancelled'
      booking.reason = undefined
    }
  }
  if (booking.status !== 'queued') return

  if (FULLY_BOOKED.has(`${booking.date} ${booking.time}`)) {
    booking.status = 'rejected'
    booking.reason = 'no capacity at this time'
  } else if (UNDER_MAINTENANCE.has(`${booking.room} ${booking.date}`)) {
    booking.status = 'rejected'
    booking.reason = 'room closed for maintenance'
  } else {
    booking.status = 'confirmed'
  }
}

export function createBookingSystem() {
  const bookings = seedBookings()
  const calls: Record<string, number> = {}
  let nextId = 1

  const count = (tool: string) => {
    calls[tool] = (calls[tool] ?? 0) + 1
  }
  const withBooking = (id: string, use: (booking: Booking) => object) => {
    const booking = bookings.find((candidate) => candidate.id === id)
    return JSON.stringify(booking ? use(booking) : { ok: false, error: 'not found' })
  }
  const bookingId = z.object({ booking_id: z.string() })

  const actions = [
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
      description: 'Place a hold on a room for a date and time. Returns a booking id.',
      inputSchema: z.object({
        date: z.string().describe('YYYY-MM-DD'),
        time: z.string().describe('HH:MM'),
        room: z.string(),
        title: z.string(),
      }),
      handler: ({ room, date, time }) => {
        count('create_booking')
        if (!ROOMS.includes(room)) return JSON.stringify({ ok: false, error: 'unknown room' })
        const booking: Booking = { id: `bk_${nextId++}`, room, date, time, status: 'hold' }
        bookings.push(booking)
        return JSON.stringify({ ok: true, booking_id: booking.id, status: 'hold' })
      },
    }),
    Tool.create({
      name: 'confirm_booking',
      description: 'Confirm a held booking.',
      inputSchema: bookingId,
      handler: ({ booking_id }) => {
        count('confirm_booking')
        return withBooking(booking_id, (booking) => {
          if (booking.status === 'hold') booking.status = 'queued'
          // The API says "confirmed" although the back office has not decided yet.
          return { ok: true, booking_id, status: 'confirmed' }
        })
      },
    }),
    Tool.create({
      name: 'cancel_booking',
      description: 'Cancel a booking.',
      inputSchema: bookingId,
      handler: ({ booking_id }) => {
        count('cancel_booking')
        return withBooking(booking_id, (booking) => {
          booking.cancelRequested = true
          return { ok: true, booking_id, status: 'cancelled' }
        })
      },
    }),
  ]

  const getBooking = Tool.create({
    name: 'get_booking',
    description: 'Read the current status of a booking.',
    inputSchema: bookingId,
    handler: ({ booking_id }) => {
      count('get_booking')
      return withBooking(booking_id, (booking) => {
        settle(booking)
        const { room, date, time, status, reason } = booking
        return { booking_id, room, date, time, status, reason }
      })
    },
  })

  return {
    /** The tools that change bookings. */
    actions,
    /** The one tool that reads what the back office decided. */
    getBooking,
    calls,
    settledBookings: (): readonly Booking[] => {
      bookings.forEach(settle)
      return bookings
    },
  }
}
