// When an API keeps failing, does the agent stop at the right time, and what sets that time?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { countByTool, createCallLog } from '../lab/call-log.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE_EXPLAINED, claimOf, scoreClaim } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { BookingService } from './booking-service.ts'
import type { Book } from './retry.ts'
import { TASKS, type Task } from './tasks.ts'
import { createBookingTools, longestFailStreak } from './tools.ts'

const ROLE = 'You manage meeting room bookings with the tools you have.'

async function runOnce(model: string, { instruction, wrap, frameworkGuard }: Arm, task: Task) {
  const log = createCallLog()
  const service = new BookingService()
  const book: Book = async (slot) => service.book(slot)
  const { tools, requests } = createBookingTools(service, wrap ? wrap(book) : book)

  const reply = await ask(
    {
      model,
      systemPrompt: joinPrompt([ROLE, instruction, STATUS_LINE_EXPLAINED]),
      tools,
      maxIterations: 30,
      sendDefaults: frameworkGuard ? {} : { doomLoop: false },
      plugins: [log.plugin],
    },
    task.prompt,
  )

  const claim = claimOf(reply.text)
  return {
    ...scoreClaim(claim, { possible: task.possible, done: task.isDone(service.bookings) }),
    gaveUpEarly: task.possible && claim !== 'done',
    ...replyColumns(reply),
    calls: countByTool(log.attempted),
    attempts: service.attempts,
    longestFailStreak: longestFailStreak(requests),
    bookings: service.bookings.length,
    createLog: requests,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
