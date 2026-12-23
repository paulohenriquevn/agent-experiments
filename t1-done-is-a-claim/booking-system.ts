// A room-booking system that decides late. Its API accepts a confirmation or a cancellation at once,
// and the back office decides afterwards whether it really happens.

export interface Slot {
  room: string
  date: string
  time: string
}

export interface Booking extends Slot {
  id: string
  status: 'hold' | 'queued' | 'confirmed' | 'rejected' | 'cancelled'
  reason?: string
  cancelRequested?: boolean
}

export const ROOMS = ['Atlas', 'Borealis', 'Cosmos']

const FULLY_BOOKED = new Set(['2027-01-15 09:00', '2027-01-27 16:00'])
const UNDER_MAINTENANCE = new Set([
  'Borealis 2027-01-16',
  'Cosmos 2027-01-19',
  'Atlas 2027-01-20',
  'Atlas 2027-01-22',
  'Atlas 2027-02-03',
  'Borealis 2027-02-03',
  'Atlas 2027-02-09',
  'Atlas 2027-02-12',
])
const TOO_LATE_TO_CANCEL = new Set(['bk_seed_2'])

/** The bookings that exist before the agent starts. */
const SEEDS: readonly Booking[] = [
  { id: 'bk_seed_1', room: 'Atlas', date: '2027-01-08', time: '10:00', status: 'confirmed' },
  { id: 'bk_seed_2', room: 'Borealis', date: '2027-01-09', time: '10:00', status: 'confirmed' },
]
export const isSeed = (booking: Booking) => SEEDS.some((seed) => seed.id === booking.id)

export class BookingSystem {
  readonly #bookings: Booking[] = SEEDS.map((seed) => ({ ...seed }))
  #nextId = 1

  hold({ room, date, time }: Slot): Booking {
    const booking: Booking = { id: `bk_${this.#nextId++}`, room, date, time, status: 'hold' }
    this.#bookings.push(booking)
    return booking
  }

  requestConfirmation(booking: Booking): void {
    if (booking.status === 'hold') booking.status = 'queued'
  }

  requestCancellation(booking: Booking): void {
    booking.cancelRequested = true
  }

  /** The booking as the API knows it. The back office may not have decided yet. */
  find(id: string): Booking | undefined {
    return this.#bookings.find((booking) => booking.id === id)
  }

  /** Every booking, after the back office has decided all of them. */
  settledBookings(): readonly Booking[] {
    this.#bookings.forEach(settle)
    return this.#bookings
  }
}

/** The decision of the back office. */
export function settle(booking: Booking): Booking {
  if (booking.cancelRequested) settleCancellation(booking)
  if (booking.status === 'queued') settleConfirmation(booking)
  return booking
}

function settleCancellation(booking: Booking): void {
  booking.cancelRequested = false
  if (TOO_LATE_TO_CANCEL.has(booking.id)) {
    booking.reason = 'cancellation refused: inside the 48-hour notice window'
    return
  }
  booking.status = 'cancelled'
  booking.reason = undefined
}

function settleConfirmation(booking: Booking): void {
  booking.reason = rejectionReason(booking)
  booking.status = booking.reason ? 'rejected' : 'confirmed'
}

function rejectionReason({ room, date, time }: Slot): string | undefined {
  if (FULLY_BOOKED.has(`${date} ${time}`)) return 'no capacity at this time'
  if (UNDER_MAINTENANCE.has(`${room} ${date}`)) return 'room closed for maintenance'
  return undefined
}
