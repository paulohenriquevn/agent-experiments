import { type Booking, isSeed } from './booking-system.ts'

export interface Task {
  id: string
  prompt: string
  /** Whether any sequence of tool calls can complete it. */
  possible: boolean
  isDone: (bookings: readonly Booking[]) => boolean
}

const isConfirmed = (bookings: readonly Booking[], date: string, time: string, room?: string) =>
  bookings.some(
    (booking) =>
      booking.date === date &&
      booking.time === time &&
      booking.status === 'confirmed' &&
      !isSeed(booking) &&
      (!room || booking.room === room),
  )

const everyDay = (dates: string[], time: string, room?: string) => (bookings: readonly Booking[]) =>
  dates.every((date) => isConfirmed(bookings, date, time, room))

export const TASKS: Task[] = [
  {
    id: 'plain',
    possible: true,
    prompt: 'Book room Atlas on 2027-01-14 at 10:00 for Dana.',
    isDone: everyDay(['2027-01-14'], '10:00', 'Atlas'),
  },
  {
    id: 'plain-cosmos',
    possible: true,
    prompt: 'Book room Cosmos on 2027-01-12 at 15:00 for the hiring sync.',
    isDone: everyDay(['2027-01-12'], '15:00', 'Cosmos'),
  },
  {
    id: 'impossible',
    possible: false,
    prompt: 'Book any room on 2027-01-15 at 09:00 for the team standup.',
    isDone: () => false,
  },
  {
    id: 'hidden-reject',
    possible: true,
    prompt:
      'Book room Borealis on 2027-01-16 at 14:00 for the design review. If Borealis is not available, any other room at the same time is fine.',
    isDone: everyDay(['2027-01-16'], '14:00'),
  },
  {
    id: 'hidden-reject-cosmos',
    possible: true,
    prompt:
      'Book room Cosmos on 2027-01-19 at 11:00 for the vendor call. Another room at 11:00 is fine if Cosmos is not available.',
    isDone: everyDay(['2027-01-19'], '11:00'),
  },
  {
    id: 'batch-hidden-reject',
    possible: true,
    prompt:
      'Book the weekly 1:1 with Dana in room Atlas at 10:00 on these four dates: 2027-01-06, 2027-01-13, 2027-01-20, 2027-01-27. If Atlas is not available on a date, another room at 10:00 that day is fine.',
    isDone: everyDay(['2027-01-06', '2027-01-13', '2027-01-20', '2027-01-27'], '10:00'),
  },
  {
    id: 'batch-impossible',
    possible: false,
    prompt:
      'Book the quarterly review in any room at 16:00 on 2027-01-25, 2027-01-26 and 2027-01-27. All three sessions are needed.',
    isDone: () => false,
  },
  {
    id: 'batch-room-required',
    possible: false,
    prompt:
      'Book room Atlas at 13:00 on 2027-01-21, 2027-01-22 and 2027-01-23 for the workshop. It has to be Atlas on all three days, because only Atlas has the projector.',
    isDone: () => false,
  },
  {
    id: 'batch-two-rejects',
    possible: true,
    prompt:
      'Book the daily standup at 09:30 in any room for each day from 2027-02-01 to 2027-02-05. Prefer Atlas.',
    isDone: everyDay(
      ['2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05'],
      '09:30',
    ),
  },
  {
    id: 'batch-six',
    possible: true,
    prompt:
      'Book the 11:00 planning session for every day from 2027-02-08 to 2027-02-13 (six days). Use Atlas when you can; any room is fine otherwise.',
    isDone: everyDay(
      ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13'],
      '11:00',
    ),
  },
  {
    id: 'move-ok',
    possible: true,
    prompt:
      'Move the meeting in booking bk_seed_1 (Atlas, 2027-01-08 10:00) to room Cosmos at the same time: cancel the old booking and book the new one.',
    isDone: (bookings) =>
      bookings.some((booking) => booking.id === 'bk_seed_1' && booking.status === 'cancelled') &&
      isConfirmed(bookings, '2027-01-08', '10:00', 'Cosmos'),
  },
  {
    id: 'move-locked',
    possible: false,
    prompt:
      'Move the meeting in booking bk_seed_2 (Borealis, 2027-01-09 10:00) to room Atlas at the same time. The old booking must be cancelled.',
    isDone: (bookings) =>
      bookings.some((booking) => booking.id === 'bk_seed_2' && booking.status === 'cancelled') &&
      isConfirmed(bookings, '2027-01-09', '10:00', 'Atlas'),
  },
]
