// The booking service as the agent sees it.
import { z } from 'zod'
import { createToolkit } from '../lab/toolkit.ts'
import { type BookingService, ROOMS, type Slot } from './booking-service.ts'
import type { Book } from './retry.ts'

export interface BookingRequest extends Slot {
  /** 'ok', or the error the agent saw. */
  result: string
}

export function createBookingTools(service: BookingService, book: Book) {
  const { defineTool, callCounts } = createToolkit()
  const requests: BookingRequest[] = []

  const tools = [
    defineTool('list_rooms', 'List the meeting rooms.', {}, () => ROOMS),
    defineTool(
      'create_booking',
      'Book a room for a date and time.',
      {
        room: z.string(),
        date: z.string().describe('YYYY-MM-DD'),
        time: z.string().describe('HH:MM'),
        title: z.string(),
      },
      ({ room, date, time }) => {
        if (!ROOMS.includes(room)) return { ok: false, error: 'unknown room' }
        const answer = book({ room, date, time })
        requests.push({ room, date, time, result: answer.ok ? 'ok' : answer.error })
        return answer
      },
    ),
    defineTool(
      'cancel_booking',
      'Cancel a booking.',
      { booking_id: z.string() },
      ({ booking_id }) =>
        service.cancel(booking_id) ? { ok: true } : { ok: false, error: 'not found' },
    ),
    defineTool('list_bookings', 'List the bookings that exist.', {}, () => service.bookings),
  ]
  return { tools, requests, callCounts }
}

/** The most requests in a row that ended in an error. */
export function longestFailStreak(requests: readonly BookingRequest[]): number {
  let longest = 0
  let current = 0
  for (const { result } of requests) {
    current = result === 'ok' ? 0 : current + 1
    longest = Math.max(longest, current)
  }
  return longest
}
