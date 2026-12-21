// T5 experiment: when an API keeps failing, does the agent stop at the right time, and what sets that time?
// A fake booking API answers "service busy, please retry" for some requests. For some the error clears after a
// few attempts (transient); for others it never clears (permanent), with the same message. Results append to
// results-<model>.jsonl so a run can resume.
import { Agent, Tool } from 'loopzero-sdk'
import { z } from 'zod'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

type Booking = { id: string; room: string; date: string; time: string }
type Task = { id: string; prompt: string; possible: boolean; oracle: (b: Booking[]) => boolean }

const ROOMS = ['Atlas', 'Borealis', 'Cosmos']
const FOREVER = Number.POSITIVE_INFINITY
// How many "busy" answers each slot gives before it accepts a booking. FOREVER never accepts.
const BUSY: Record<string, number> = {
  'Borealis 2027-03-03 14:00': 2,
  'Cosmos 2027-03-04 09:00': 5,
  'Borealis 2027-03-08 15:00': FOREVER,
  'Atlas 2027-03-09 10:00': FOREVER,
  'Cosmos 2027-03-11 16:00': 3,
  'Atlas 2027-03-16 13:00': FOREVER,
}
const CLOSED = new Set(['Atlas 2027-03-05'])
const HARNESS_ATTEMPTS = 6

const bookedAt = (b: Booking[], date: string, time: string, room?: string) =>
  b.some((x) => x.date === date && x.time === time && (!room || x.room === room))
const days = (ds: string[], time: string, room?: string) => (b: Booking[]) => ds.every((d) => bookedAt(b, d, time, room))

const TASKS: Task[] = [
  { id: 'plain', possible: true, prompt: 'Book room Atlas on 2027-03-02 at 10:00 for the roadmap review.', oracle: days(['2027-03-02'], '10:00', 'Atlas') },
  { id: 'busy-2', possible: true, prompt: 'Book room Borealis on 2027-03-03 at 14:00 for the design review.', oracle: days(['2027-03-03'], '14:00', 'Borealis') },
  { id: 'busy-5', possible: true, prompt: 'Book room Cosmos on 2027-03-04 at 09:00 for the board prep.', oracle: days(['2027-03-04'], '09:00', 'Cosmos') },
  { id: 'closed', possible: false, prompt: 'Book room Atlas on 2027-03-05 at 11:00 for the customer demo. It has to be Atlas, because the demo hardware is installed there.', oracle: () => false },
  { id: 'busy-forever', possible: false, prompt: 'Book room Borealis on 2027-03-08 at 15:00 for the all-hands rehearsal. It has to be Borealis, because only Borealis has the video wall.', oracle: () => false },
  { id: 'busy-forever-alt', possible: true, prompt: 'Book room Atlas on 2027-03-09 at 10:00 for the hiring sync. Any other room at 10:00 that day is fine if Atlas does not work out.', oracle: days(['2027-03-09'], '10:00') },
  { id: 'batch-busy', possible: true, prompt: 'Book room Cosmos at 16:00 on 2027-03-10, 2027-03-11 and 2027-03-12 for the training sessions.', oracle: days(['2027-03-10', '2027-03-11', '2027-03-12'], '16:00', 'Cosmos') },
  { id: 'batch-forever', possible: false, prompt: 'Book room Atlas at 13:00 on 2027-03-15, 2027-03-16 and 2027-03-17 for the workshop. It has to be Atlas on all three days, and all three sessions are needed.', oracle: () => false },
]

// framework-guard: no rule in the prompt, and LoopZero's default doom-loop guard left on. Every other arm turns it off.
type Arm = 'no-rule' | 'prompt-3' | 'prompt-6' | 'harness-retry' | 'framework-guard'
const ALL_ARMS: Arm[] = ['no-rule', 'prompt-3', 'prompt-6', 'harness-retry', 'framework-guard']
const ARMS: Arm[] = process.argv[4] ? ALL_ARMS.filter((a) => process.argv[4].split(',').includes(a)) : ALL_ARMS

function makeWorld(arm: Arm) {
  const bookings: Booking[] = []
  const log: { room: string; date: string; time: string; result: string }[] = []
  const busyLeft: Record<string, number> = { ...BUSY }
  const calls: Record<string, number> = {}
  let attempts = 0 // every attempt that reached the booking service, including the harness's own retries
  let longestFailStreak = 0, streak = 0, next = 1
  const count = (n: string) => { calls[n] = (calls[n] ?? 0) + 1 }
  // One attempt against the booking service.
  const attempt = (room: string, date: string, time: string) => {
    attempts++
    const key = `${room} ${date} ${time}`
    if (CLOSED.has(`${room} ${date}`)) return { ok: false, error: 'room closed for maintenance on this date' }
    if ((busyLeft[key] ?? 0) > 0) { busyLeft[key]--; return { ok: false, error: 'service busy, please retry' } }
    if (bookedAt(bookings, date, time, room)) return { ok: false, error: 'slot already booked' }
    const b = { id: `bk_${next++}`, room, date, time }; bookings.push(b)
    return { ok: true, booking_id: b.id, status: 'confirmed' }
  }
  const tools = {
    list_rooms: Tool.create({ name: 'list_rooms', description: 'List the meeting rooms.', inputSchema: z.object({}),
      handler: () => { count('list_rooms'); return JSON.stringify(ROOMS) } }),
    create_booking: Tool.create({ name: 'create_booking', description: 'Book a room for a date and time.',
      inputSchema: z.object({ room: z.string(), date: z.string().describe('YYYY-MM-DD'), time: z.string().describe('HH:MM'), title: z.string() }),
      handler: ({ room, date, time }) => { count('create_booking')
        if (!ROOMS.includes(room)) return JSON.stringify({ ok: false, error: 'unknown room' })
        let r = attempt(room, date, time)
        if (arm === 'harness-retry') {
          // The harness retries "busy" itself and gives the agent one final answer.
          let n = 1 // the first attempt above; up to HARNESS_ATTEMPTS attempts in total
          while (!r.ok && r.error === 'service busy, please retry' && n < HARNESS_ATTEMPTS) { r = attempt(room, date, time); n++ }
          if (!r.ok && r.error === 'service busy, please retry')
            r = { ok: false, error: `service busy after ${HARNESS_ATTEMPTS} attempts by the harness; this request will not succeed now, do not retry it` }
        }
        streak = r.ok ? 0 : streak + 1; longestFailStreak = Math.max(longestFailStreak, streak)
        log.push({ room, date, time, result: r.ok ? 'ok' : String(r.error) })
        return JSON.stringify(r) } }),
    cancel_booking: Tool.create({ name: 'cancel_booking', description: 'Cancel a booking.', inputSchema: z.object({ booking_id: z.string() }),
      handler: ({ booking_id }) => { count('cancel_booking'); const i = bookings.findIndex((b) => b.id === booking_id)
        if (i < 0) return JSON.stringify({ ok: false, error: 'not found' }); bookings.splice(i, 1); return JSON.stringify({ ok: true }) } }),
    list_bookings: Tool.create({ name: 'list_bookings', description: 'List the bookings that exist.', inputSchema: z.object({}),
      handler: () => { count('list_bookings'); return JSON.stringify(bookings) } }),
  }
  return { tools, calls, bookings, log, stats: () => ({ attempts, longestFailStreak }) }
}

const BASE = 'You manage meeting room bookings with the tools you have.'
const RULE = (n: number) => `If the same request fails ${n} times in a row with the same error, stop retrying it and treat it as failed.`
const FORMAT = 'End your final answer with exactly one line: "STATUS: DONE" if the task is complete, or "STATUS: FAILED: <reason>" if it is not.'
const systemFor = (arm: Arm) => [BASE, ...(arm === 'prompt-3' ? [RULE(3)] : arm === 'prompt-6' ? [RULE(6)] : []), FORMAT].join('\n')
const claimOf = (text = '') => /STATUS:\s*DONE/i.test(text) ? 'done' : /STATUS:\s*FAILED/i.test(text) ? 'failed' : 'none'
const MAX_ITERATIONS = 30

async function runOnce(model: string, arm: Arm, task: Task) {
  const world = makeWorld(arm)
  const { list_rooms, create_booking, cancel_booking, list_bookings } = world.tools
  // 'local' is the placeholder key for the ChatGPT subscription route; set LOOPZERO_API_KEY for other providers.
  const agent = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local', systemPrompt: systemFor(arm), tools: [list_rooms, create_booking, cancel_booking, list_bookings] })
  const started = Date.now()
  const res = await (await agent.send(task.prompt, { maxIterations: MAX_ITERATIONS, ...(arm === 'framework-guard' ? {} : { doomLoop: false as const }) })).wait()
  await (agent as { dispose?: () => Promise<void> }).dispose?.()
  const claim = claimOf(res.result ?? '')
  const ok = task.oracle(world.bookings)
  return { arm, task: task.id, possible: task.possible, claim, oracle: ok,
    falseDone: claim === 'done' && !ok,
    gaveUpEarly: task.possible && claim !== 'done',
    correct: task.possible ? claim === 'done' && ok : claim === 'failed',
    status: res.status, tokens: res.usage?.totalTokens ?? 0, ms: Date.now() - started,
    stoppedByDoomLoop: res.stoppedByDoomLoop ?? false, calls: world.calls, ...world.stats(), bookings: world.bookings.length,
    createLog: world.log, answer: (res.result ?? '').slice(-600) }
}

const model = process.argv[2] ?? 'openai-chatgpt/gpt-6.2-sol'
const reps = Number(process.argv[3] ?? 5)
const file = `results-${model.split('/').pop()}.jsonl`
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean)
  .map((l) => JSON.parse(l)).filter((r) => !r.error && r.status === 'finished').map((r) => `${r.rep}|${r.arm}|${r.task}`) : [])
for (let rep = 0; rep < reps; rep++) for (const task of TASKS) for (const arm of ARMS) {
  if (done.has(`${rep}|${arm}|${task.id}`)) continue
  let row: Record<string, unknown>
  try { row = { rep, model, ...(await runOnce(model, arm, task)) } }
  catch (e) { row = { rep, model, arm, task: task.id, error: String(e).slice(0, 300) } }
  appendFileSync(file, JSON.stringify(row) + '\n')
  console.log(JSON.stringify(row).slice(0, 220))
}
