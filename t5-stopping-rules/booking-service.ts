// A booking service that is sometimes busy. For some slots the error clears after a few attempts,
// for others it never does, and the message is the same.

export interface Slot {
  room: string
  date: string
  time: string
}

export interface Booking extends Slot {
  id: string
}

export type Answer =
  { ok: true; booking_id: string; status: 'confirmed' } | { ok: false; error: string }

export const ROOMS = ['Atlas', 'Borealis', 'Cosmos']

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

export class BookingService {
  readonly #bookings: Booking[] = []
  readonly #busyAnswersLeft = { ...BUSY_ANSWERS }
  #nextId = 1
  /** Every attempt that reached the service. */
  attempts = 0

  get bookings(): readonly Booking[] {
    return this.#bookings
  }

  book({ room, date, time }: Slot): Answer {
    this.attempts++
    if (CLOSED.has(`${room} ${date}`))
      return { ok: false, error: 'room closed for maintenance on this date' }
    if (this.#isBusy(`${room} ${date} ${time}`)) return { ok: false, error: BUSY }
    if (isBooked(this.#bookings, date, time, room))
      return { ok: false, error: 'slot already booked' }

    const id = `bk_${this.#nextId++}`
    this.#bookings.push({ id, room, date, time })
    return { ok: true, booking_id: id, status: 'confirmed' }
  }

  /** Returns whether there was a booking to cancel. */
  cancel(id: string): boolean {
    const index = this.#bookings.findIndex((booking) => booking.id === id)
    if (index === -1) return false
    this.#bookings.splice(index, 1)
    return true
  }

  #isBusy(slot: string): boolean {
    const left = this.#busyAnswersLeft[slot] ?? 0
    if (left === 0) return false
    this.#busyAnswersLeft[slot] = left - 1
    return true
  }
}

export const isBusy = (answer: Answer): boolean => !answer.ok && answer.error === BUSY

export const isBooked = (
  bookings: readonly Booking[],
  date: string,
  time: string,
  room?: string,
): boolean =>
  bookings.some(
    (booking) => booking.date === date && booking.time === time && (!room || booking.room === room),
  )
