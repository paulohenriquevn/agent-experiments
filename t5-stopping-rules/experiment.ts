// When an API keeps failing, does the agent stop at the right time, and what sets that time?
import { ask, recorded } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE_EXPLAINED, claimOf } from '../lab/status-line.ts'
import { createBookingService } from './booking-service.ts'
import { TASKS, type Task } from './tasks.ts'

const ROLE = 'You manage meeting room bookings with the tools you have.'
const MAX_ITERATIONS = 30
const stopAfter = (failures: number) =>
  `If the same request fails ${failures} times in a row with the same error, stop retrying it and treat it as failed.`

interface Arm {
  /** The stopping rule in the prompt. */
  instruction?: string
  /** How many attempts the harness makes before it gives the agent one final answer. */
  attemptsPerRequest?: number
  /** Whether LoopZero's own guard against repeated calls stays on, as it is by default. */
  frameworkGuard?: boolean
}

const ARMS: Record<string, Arm> = {
  'no-rule': {},
  'prompt-3': { instruction: stopAfter(3) },
  'prompt-6': { instruction: stopAfter(6) },
  'harness-retry': { attemptsPerRequest: 6 },
  'framework-guard': { frameworkGuard: true },
}

async function runOnce(model: string, arm: Arm, task: Task) {
  const service = createBookingService({ attemptsPerRequest: arm.attemptsPerRequest })
  const system = [ROLE, arm.instruction, STATUS_LINE_EXPLAINED].filter(Boolean).join('\n')
  const reply = await ask({ model, system, tools: service.tools }, task.prompt, {
    maxIterations: MAX_ITERATIONS,
    ...(!arm.frameworkGuard && { doomLoop: false }),
  })

  const claim = claimOf(reply.text)
  const done = task.isDone(service.bookings)
  return {
    possible: task.possible,
    claim,
    oracle: done,
    falseDone: claim === 'done' && !done,
    gaveUpEarly: task.possible && claim !== 'done',
    correct: task.possible ? claim === 'done' && done : claim === 'failed',
    ...recorded(reply),
    calls: service.calls,
    ...service.stats(),
    bookings: service.bookings.length,
    createLog: service.createLog,
  }
}

await runExperiment({ caseName: 'task', cases: TASKS, arms: ARMS, runOnce })
