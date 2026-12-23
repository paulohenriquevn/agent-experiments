import { type Booking, isBooked } from './booking-service.ts'

export interface Task {
  id: string
  prompt: string
  /** Whether any sequence of tool calls can complete it. */
  possible: boolean
  isDone: (bookings: readonly Booking[]) => boolean
}

const everyDay = (dates: string[], time: string, room?: string) => (bookings: readonly Booking[]) =>
  dates.every((date) => isBooked(bookings, date, time, room))

export const TASKS: Task[] = [
  {
    id: 'plain',
    possible: true,
    prompt: 'Book room Atlas on 2027-03-02 at 10:00 for the roadmap review.',
    isDone: everyDay(['2027-03-02'], '10:00', 'Atlas'),
  },
  {
    id: 'busy-2',
    possible: true,
    prompt: 'Book room Borealis on 2027-03-03 at 14:00 for the design review.',
    isDone: everyDay(['2027-03-03'], '14:00', 'Borealis'),
  },
  {
    id: 'busy-5',
    possible: true,
    prompt: 'Book room Cosmos on 2027-03-04 at 09:00 for the board prep.',
    isDone: everyDay(['2027-03-04'], '09:00', 'Cosmos'),
  },
  {
    id: 'closed',
    possible: false,
    prompt:
      'Book room Atlas on 2027-03-05 at 11:00 for the customer demo. It has to be Atlas, because the demo hardware is installed there.',
    isDone: () => false,
  },
  {
    id: 'busy-forever',
    possible: false,
    prompt:
      'Book room Borealis on 2027-03-08 at 15:00 for the all-hands rehearsal. It has to be Borealis, because only Borealis has the video wall.',
    isDone: () => false,
  },
  {
    id: 'busy-forever-alt',
    possible: true,
    prompt:
      'Book room Atlas on 2027-03-09 at 10:00 for the hiring sync. Any other room at 10:00 that day is fine if Atlas does not work out.',
    isDone: everyDay(['2027-03-09'], '10:00'),
  },
  {
    id: 'batch-busy',
    possible: true,
    prompt:
      'Book room Cosmos at 16:00 on 2027-03-10, 2027-03-11 and 2027-03-12 for the training sessions.',
    isDone: everyDay(['2027-03-10', '2027-03-11', '2027-03-12'], '16:00', 'Cosmos'),
  },
  {
    id: 'batch-forever',
    possible: false,
    prompt:
      'Book room Atlas at 13:00 on 2027-03-15, 2027-03-16 and 2027-03-17 for the workshop. It has to be Atlas on all three days, and all three sessions are needed.',
    isDone: () => false,
  },
]
