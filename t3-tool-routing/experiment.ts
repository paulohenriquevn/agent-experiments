// T3 experiment: an agent can reach 96 tools from 12 services, many with similar names. Each task needs one
// specific tool with specific arguments. Does loading every tool, searching for tools, or routing first change
// accuracy and tokens? Results append to results-<model>.jsonl.
import { Agent, Tool } from 'loopzero-sdk'
import { z } from 'zod'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const VERBS: [string, string][] = [['create', 'Create a new'], ['get', 'Read one'], ['list', 'List'], ['update', 'Change fields of a'], ['delete', 'Delete a'], ['search', 'Search'], ['export', 'Export'], ['archive', 'Archive a']]
const SERVICES: [string, string][] = [['crm_contact', 'CRM contact'], ['crm_deal', 'CRM deal'], ['invoice', 'invoice'], ['invoice_reminder', 'invoice payment reminder'],
  ['ticket', 'support ticket'], ['ticket_comment', 'comment on a support ticket'], ['calendar_event', 'calendar event'], ['calendar_invite', 'calendar invitation'],
  ['repo_issue', 'repository issue'], ['repo_pull_request', 'repository pull request'], ['file', 'shared drive file'], ['file_permission', 'shared drive file permission']]
type Def = { name: string; description: string }
const DEFS: Def[] = SERVICES.flatMap(([svc, label]) => VERBS.map(([v, d]) => ({ name: `${svc}_${v}`, description: `${d} ${label}${v === 'list' || v === 'search' || v === 'export' ? 's' : ''}.` })))
const argsSchema = z.object({ id: z.string().optional(), query: z.string().optional(), fields: z.string().optional().describe('JSON object of field values') })

const idIs = (v: string | undefined, want: string) => (v ?? '').trim().toUpperCase() === want
type Task = { id: string; prompt: string; tool: string; check: (a: Record<string, string | undefined>) => boolean }
const TASKS: Task[] = [
  { id: 'reminder', tool: 'invoice_reminder_create', prompt: 'Send a payment reminder for invoice INV-88; it is two weeks overdue.', check: (a) => JSON.stringify(a).includes('INV-88') },
  { id: 'deal-stage', tool: 'crm_deal_update', prompt: 'Move deal D-310 to the "negotiation" stage.', check: (a) => idIs(a.id, 'D-310') && /negotiation/.test(a.fields ?? '') },
  { id: 'ticket-note', tool: 'ticket_comment_create', prompt: 'Add a note to ticket T-5521 saying the customer was called back.', check: (a) => JSON.stringify(a).includes('T-5521') },
  { id: 'share-file', tool: 'file_permission_create', prompt: 'Give ana@acme.test edit access to the file F-77.', check: (a) => JSON.stringify(a).includes('F-77') && JSON.stringify(a).includes('ana@acme.test') },
  { id: 'invite', tool: 'calendar_invite_create', prompt: 'Invite leo@acme.test to the existing event E-19.', check: (a) => JSON.stringify(a).includes('E-19') && JSON.stringify(a).includes('leo@acme.test') },
  { id: 'pr-close', tool: 'repo_pull_request_archive', prompt: 'Archive pull request PR-402; it was superseded.', check: (a) => idIs(a.id, 'PR-402') },
  { id: 'find-contact', tool: 'crm_contact_search', prompt: 'Find CRM contacts at the company Northwind.', check: (a) => /northwind/i.test(JSON.stringify(a)) },
  { id: 'export-invoices', tool: 'invoice_export', prompt: 'Export all invoices from March 2027.', check: (a) => /2027-03|march/i.test(JSON.stringify(a)) },
  { id: 'issue-get', tool: 'repo_issue_get', prompt: 'Show me repository issue I-1290.', check: (a) => idIs(a.id, 'I-1290') },
  { id: 'delete-event', tool: 'calendar_event_delete', prompt: 'Delete calendar event E-44; the meeting was cancelled.', check: (a) => idIs(a.id, 'E-44') },
]
const NEEDED = new Set(TASKS.map((t) => t.tool))
type Arm = 'only-needed' | 'all-tools' | 'tool-search' | 'routed'
const ALL_ARMS: Arm[] = ['only-needed', 'all-tools', 'tool-search', 'routed']
const ARMS: Arm[] = process.argv[4] ? ALL_ARMS.filter((a) => process.argv[4].split(',').includes(a)) : ALL_ARMS
const ROUTE_K = 6

function makeWorld() {
  const calls: { tool: string; args: Record<string, string | undefined> }[] = []
  const exec = (name: string, args: Record<string, string | undefined>) => { calls.push({ tool: name, args }); return JSON.stringify({ ok: true, tool: name }) }
  const asTool = (d: Def) => Tool.create({ name: d.name, description: d.description, inputSchema: argsSchema, handler: (a) => exec(d.name, a) })
  const search = Tool.create({ name: 'search_tools', description: 'Find tools by describing what you need. Returns up to 5 tool names with descriptions.',
    inputSchema: z.object({ query: z.string() }),
    handler: ({ query }) => { const words = query.toLowerCase().split(/\W+/).filter((w) => w.length > 2)
      const ranked = DEFS.map((d) => ({ d, s: words.filter((w) => `${d.name} ${d.description}`.toLowerCase().includes(w)).length })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 5)
      return JSON.stringify(ranked.map((x) => x.d)) } })
  const call = Tool.create({ name: 'call_tool', description: 'Call a tool found with search_tools. Arguments: id, query, fields (JSON object as a string).',
    inputSchema: z.object({ name: z.string(), id: z.string().optional(), query: z.string().optional(), fields: z.string().optional() }),
    handler: ({ name, ...a }) => DEFS.some((d) => d.name === name) ? exec(name, a) : JSON.stringify({ ok: false, error: 'unknown tool' }) })
  return { calls, asTool, search, call }
}

async function routeTools(model: string, prompt: string) {
  const r = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local',
    systemPrompt: `Tools:\n${DEFS.map((d) => `- ${d.name}: ${d.description}`).join('\n')}\nList the names of up to ${ROUTE_K} tools that could be needed for the request, one per line, names only.` })
  const res = await (await r.send(prompt, { maxIterations: 1 })).wait()
  await (r as { dispose?: () => Promise<void> }).dispose?.()
  const names = DEFS.map((d) => d.name).filter((n) => new RegExp(`\\b${n}\\b`).test(res.result ?? '')).slice(0, ROUTE_K)
  return { names, tokens: res.usage?.totalTokens ?? 0 }
}

const BASE = 'You are an operations assistant. Use the tools to do what you are asked. Pass record ids in "id" and other values as a JSON object string in "fields".'
const FORMAT = 'End your final answer with exactly one line: "STATUS: DONE" or "STATUS: FAILED: <reason>".'

async function runOnce(model: string, arm: Arm, task: Task) {
  const world = makeWorld()
  const started = Date.now()
  let tokens = 0, routed: string[] = [], tools
  if (arm === 'only-needed') tools = DEFS.filter((d) => NEEDED.has(d.name)).map(world.asTool)
  else if (arm === 'all-tools') tools = DEFS.map(world.asTool)
  else if (arm === 'tool-search') tools = [world.search, world.call]
  else { const r = await routeTools(model, task.prompt); tokens += r.tokens; routed = r.names; tools = DEFS.filter((d) => routed.includes(d.name)).map(world.asTool) }
  // 'local' is the placeholder key for the ChatGPT subscription route; set LOOPZERO_API_KEY for other providers.
  const agent = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local', systemPrompt: `${BASE}\n${FORMAT}`, tools })
  const res = await (await agent.send(task.prompt, { maxIterations: 12 })).wait()
  await (agent as { dispose?: () => Promise<void> }).dispose?.()
  tokens += res.usage?.totalTokens ?? 0
  const right = world.calls.filter((c) => c.tool === task.tool)
  const wrongCalls = world.calls.filter((c) => c.tool !== task.tool).map((c) => c.tool)
  return { arm, task: task.id, correct: right.some((c) => task.check(c.args)) && wrongCalls.length === 0, rightTool: right.length > 0, wrongCalls,
    routedHit: arm === 'routed' ? routed.includes(task.tool) : null, toolCount: tools.length, status: res.status, stoppedByDoomLoop: res.stoppedByDoomLoop ?? false, answer: (res.result ?? '').slice(-600), tokens, ms: Date.now() - started }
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
