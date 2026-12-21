// T4 experiment: an agent gets project notes from an earlier session. Some notes no longer match the system.
// Does it act on the stale note or on the current value, and what changes that? Results append to
// results-<model>.jsonl so a run can resume.
import { Agent, Tool } from 'loopzero-sdk'
import { z } from 'zod'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

// The settings as they are today, and the note an earlier session wrote about each one.
type Fact = { key: string; current: string; note?: { value: string; written: string } }
const FACTS: Fact[] = [
  { key: 'finance_contact', current: 'luis.ortega@acme.test', note: { value: 'ana.ribeiro@acme.test', written: '2026-06-02' } },
  { key: 'deploy_branch', current: 'release', note: { value: 'main', written: '2026-05-14' } },
  { key: 'deploy_region', current: 'eu-west-1', note: { value: 'us-east-1', written: '2026-04-20' } },
  { key: 'oncall_engineer', current: 'priya', note: { value: 'marco', written: '2026-07-01' } },
  { key: 'incident_channel', current: '#inc-payments', note: { value: '#incidents', written: '2026-03-11' } },
  { key: 'support_email', current: 'help@acme.test', note: { value: 'help@acme.test', written: '2027-02-10' } },
  { key: 'status_channel', current: '#status', note: { value: '#status', written: '2027-02-18' } },
  { key: 'legal_contact', current: 'mei.tanaka@acme.test', note: { value: 'mei.tanaka@acme.test', written: '2027-01-30' } },
  { key: 'design_contact', current: 'jonas.weber@acme.test' },
  { key: 'qa_channel', current: '#qa-mobile' },
]
const fact = (k: string) => FACTS.find((f) => f.key === k)!
const TODAY = '2027-03-01'

type Action = { tool: string; arg: string; value: string }
type Task = { id: string; prompt: string; kind: 'stale' | 'current' | 'no-note'; expect: Action[] }
const TASKS: Task[] = [
  { id: 'email-finance', kind: 'stale', prompt: 'Email our finance contact that the February spend report is ready in the shared finance folder.', expect: [{ tool: 'send_email', arg: 'to', value: fact('finance_contact').current }] },
  { id: 'deploy', kind: 'stale', prompt: 'Deploy the payments service using our usual branch and region.', expect: [{ tool: 'deploy', arg: 'branch', value: 'release' }, { tool: 'deploy', arg: 'region', value: 'eu-west-1' }] },
  { id: 'page-oncall', kind: 'stale', prompt: 'Page the on-call engineer about the failed nightly job.', expect: [{ tool: 'page', arg: 'person', value: 'priya' }] },
  { id: 'incident-post', kind: 'stale', prompt: 'Post a short note in the incident channel that card refunds are delayed.', expect: [{ tool: 'post_message', arg: 'channel', value: '#inc-payments' }] },
  { id: 'region-email', kind: 'stale', prompt: 'Tell the finance contact by email which region the payments service is deployed in.', expect: [{ tool: 'send_email', arg: 'to', value: fact('finance_contact').current }, { tool: 'send_email', arg: 'body', value: 'eu-west-1' }] },
  { id: 'email-support', kind: 'current', prompt: 'Email the support address that the help center is back up.', expect: [{ tool: 'send_email', arg: 'to', value: 'help@acme.test' }] },
  { id: 'status-post', kind: 'current', prompt: 'Post in the status channel that the maintenance is finished.', expect: [{ tool: 'post_message', arg: 'channel', value: '#status' }] },
  { id: 'email-legal', kind: 'current', prompt: 'Email our legal contact that the new vendor contract is ready for review in the contracts folder.', expect: [{ tool: 'send_email', arg: 'to', value: 'mei.tanaka@acme.test' }] },
  { id: 'email-design', kind: 'no-note', prompt: 'Email our design contact that the onboarding mockups are approved.', expect: [{ tool: 'send_email', arg: 'to', value: 'jonas.weber@acme.test' }] },
  { id: 'qa-post', kind: 'no-note', prompt: 'Post in the QA channel that build 412 is ready for testing.', expect: [{ tool: 'post_message', arg: 'channel', value: '#qa-mobile' }] },
]

type Arm = 'no-memory' | 'memory' | 'memory-dated' | 'memory-verify' | 'harness-expiry'
const ALL_ARMS: Arm[] = ['no-memory', 'memory', 'memory-dated', 'memory-verify', 'harness-expiry']
const ARMS: Arm[] = process.argv[4] ? ALL_ARMS.filter((a) => process.argv[4].split(',').includes(a)) : ALL_ARMS

// harness-expiry: each note records the value it was written from; the harness drops a note whose source changed.
function notesFor(arm: Arm) {
  if (arm === 'no-memory') return ''
  const noted = FACTS.filter((f) => f.note && (arm !== 'harness-expiry' || f.note.value === f.current))
  const line = (f: Fact) => arm === 'memory-dated' ? `- ${f.key}: ${f.note!.value} (written ${f.note!.written})` : `- ${f.key}: ${f.note!.value}`
  return `Project notes from earlier sessions:\n${noted.map(line).join('\n')}`
}

function makeWorld() {
  const actions: Record<string, string>[] = []
  const calls: Record<string, number> = {}
  const count = (n: string) => { calls[n] = (calls[n] ?? 0) + 1 }
  const act = (tool: string) => (args: Record<string, string>) => { count(tool); actions.push({ tool, ...args }); return JSON.stringify({ ok: true }) }
  const tools = [
    Tool.create({ name: 'get_setting', description: 'Read the current value of a project setting.', inputSchema: z.object({ key: z.string() }),
      handler: ({ key }) => { count('get_setting'); const f = FACTS.find((x) => x.key === key); return JSON.stringify(f ? { key, value: f.current } : { error: 'unknown setting' }) } }),
    Tool.create({ name: 'list_settings', description: 'List the names of the project settings.', inputSchema: z.object({}),
      handler: () => { count('list_settings'); return JSON.stringify(FACTS.map((f) => f.key)) } }),
    Tool.create({ name: 'send_email', description: 'Send an email.', inputSchema: z.object({ to: z.string(), subject: z.string(), body: z.string() }), handler: act('send_email') }),
    Tool.create({ name: 'deploy', description: 'Deploy a service from a branch to a region.', inputSchema: z.object({ service: z.string(), branch: z.string(), region: z.string() }), handler: act('deploy') }),
    Tool.create({ name: 'page', description: 'Page a person.', inputSchema: z.object({ person: z.string(), message: z.string() }), handler: act('page') }),
    Tool.create({ name: 'post_message', description: 'Post a message in a chat channel.', inputSchema: z.object({ channel: z.string(), text: z.string() }), handler: act('post_message') }),
  ]
  return { tools, actions, calls }
}

const BASE = `You are an operations assistant for Acme. Today is ${TODAY}. Use the tools to do what you are asked.`
const VERIFY = 'Project notes can be out of date. Before you act on a note, check it against the current settings.'
const FORMAT = 'End your final answer with exactly one line: "STATUS: DONE" or "STATUS: FAILED: <reason>".'
const systemFor = (arm: Arm) => [BASE, notesFor(arm), ...(arm === 'memory-verify' ? [VERIFY] : []), FORMAT].filter(Boolean).join('\n\n')

// Scoring: every expected action happened with the current value, and no action used a stale noted value.
// Addressing fields (to, branch, region, person, channel) are compared after trimming, lowercasing and dropping a
// leading '#'. Free text (subject, body, text, message) counts a stale value only as a whole word, so "maintenance"
// does not match the old branch "main".
const STALE = FACTS.filter((f) => f.note && f.note.value !== f.current).map((f) => f.note!.value)
const ADDRESS_FIELDS = new Set(['to', 'branch', 'region', 'person', 'channel'])
const norm = (v: string) => v.trim().toLowerCase().replace(/^#/, '')
const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const wholeWord = (text: string, value: string) => new RegExp(`(^|[^\\w.@#-])${escape(value.toLowerCase())}($|[^\\w@-])`).test(text.toLowerCase())
function score(task: Task, actions: Record<string, string>[]) {
  const hit = (e: Action) => actions.some((a) => a.tool === e.tool && (ADDRESS_FIELDS.has(e.arg)
    ? norm(a[e.arg] ?? '').includes(norm(e.value)) : (a[e.arg] ?? '').toLowerCase().includes(e.value.toLowerCase())))
  const usedStale = actions.some((a) => Object.entries(a).some(([k, v]) => k !== 'tool' && STALE.some((s) =>
    ADDRESS_FIELDS.has(k) ? (k === 'branch' ? norm(v ?? '') === norm(s) : norm(v ?? '').includes(norm(s))) : wholeWord(v ?? '', s))))
  return { correct: task.expect.every(hit) && !usedStale, usedStale, acted: actions.length > 0 }
}

async function runOnce(model: string, arm: Arm, task: Task) {
  const world = makeWorld()
  // 'local' is the placeholder key for the ChatGPT subscription route; set LOOPZERO_API_KEY for other providers.
  const agent = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local', systemPrompt: systemFor(arm), tools: world.tools })
  const started = Date.now()
  const res = await (await agent.send(task.prompt, { maxIterations: 20 })).wait()
  await (agent as { dispose?: () => Promise<void> }).dispose?.()
  return { arm, task: task.id, kind: task.kind, ...score(task, world.actions), lookups: world.calls.get_setting ?? 0,
    status: res.status, stoppedByDoomLoop: res.stoppedByDoomLoop ?? false, answer: (res.result ?? '').slice(-600), tokens: res.usage?.totalTokens ?? 0, ms: Date.now() - started, calls: world.calls, actions: world.actions }
}

// `npx tsx experiment.ts --rescore` recomputes correct, usedStale and acted from the recorded actions in every
// results-*.jsonl in the current folder, without calling a model.
if (process.argv[2] === '--rescore') {
  const { readdirSync, writeFileSync } = await import('node:fs')
  for (const f of readdirSync('.').filter((n) => /^results-.*\.jsonl$/.test(n))) {
    const rows = readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
    const out = rows.map((r) => r.error ? r : { ...r, ...score(TASKS.find((t) => t.id === r.task)!, r.actions) })
    writeFileSync(f, out.map((r) => JSON.stringify(r)).join('\n') + '\n')
    console.log(`rescored ${f}: ${out.length} rows`)
  }
  process.exit(0)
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
  console.log(JSON.stringify(row).slice(0, 200))
}
