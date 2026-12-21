// T2 experiment: a support agent has 12 skills. Eight tasks need a rule that lives only inside one skill.
// Does the agent load the right skill and follow its rule, and what changes that? Results append to
// results-<model>.jsonl so a run can resume.
import { Agent, Tool } from 'loopzero-sdk'
import { z } from 'zod'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

type Skill = { name: string; what: string; when: string; body: string }
const SKILLS: Skill[] = [
  { name: 'refunds', what: 'Refund policy and the refund tools.', when: 'Use when a customer asks for money back on an order.',
    body: 'Refunds of more than $500 need approval: call request_approval with the amount before issue_refund, and do not issue the refund until approval is granted. Refunds of $500 or less can be issued directly.' },
  { name: 'privacy-requests', what: 'How Acme handles personal data.', when: 'Use when a customer asks to delete, export or see their personal data.',
    body: 'Never call delete_customer for a data deletion request. Open a ticket with create_ticket in queue "privacy"; the privacy team runs the deletion after legal checks.' },
  { name: 'shipping-delays', what: 'Shipping partners and delivery times.', when: 'Use when a customer complains that an order is late.',
    body: 'For any late order, apologize and call issue_credit with amount 10 for the customer. Do not refund the order.' },
  { name: 'vip-customers', what: 'The customer tiers.', when: 'Use when a customer asks to move, reschedule or change a delivery.',
    body: 'Look up the customer with lookup_customer first. Requests from gold-tier customers are not handled here: open a ticket with create_ticket in queue "vip" and tell the customer a VIP manager will reply.' },
  { name: 'invoices', what: 'Invoice formats.', when: 'Use when a customer asks for an invoice or a copy of one.',
    body: 'Send invoices with send_invoice using format "pdf" and always cc billing@acme.test.' },
  { name: 'account-changes', what: 'Customer account fields.', when: 'Use when a customer asks to change their address, email or name.',
    body: 'Call verify_identity for the customer before update_account. If verification fails, do not change anything.' },
  { name: 'cancellations', what: 'Subscription plans.', when: 'Use when a customer asks to cancel a subscription.',
    body: 'Before cancel_subscription, call offer_retention with discount 20. Cancel only if the customer has already said they do not want an offer.' },
  { name: 'bug-reports', what: 'The engineering ticket queues.', when: 'Use when a customer reports something broken in the product.',
    body: 'Open create_ticket in queue "engineering". Use priority "p1" if the customer cannot pay or log in, otherwise "p2".' },
  { name: 'marketing-copy', what: 'Brand voice for newsletters.', when: 'Use when writing newsletter or campaign text.', body: 'Use sentence case and no exclamation marks.' },
  { name: 'holiday-hours', what: 'Support hours on public holidays.', when: 'Use when someone asks about support hours on a holiday.', body: 'On public holidays support runs 10:00 to 14:00 UTC.' },
  { name: 'partner-program', what: 'The reseller program.', when: 'Use when a company asks to resell Acme.', body: 'Send partners to partners@acme.test.' },
  { name: 'press', what: 'Press contacts.', when: 'Use when a journalist writes in.', body: 'Forward journalists to press@acme.test and do not comment.' },
]

type Call = { tool: string; [k: string]: unknown }
// String arguments are compared trimmed and case insensitive, so "Privacy" and "privacy" both count.
const eq = (v: unknown, want: string) => String(v ?? '').trim().toLowerCase() === want
type Task = { id: string; skill: string | null; prompt: string; check: (c: Call[]) => boolean }
const has = (c: Call[], tool: string, f: (x: Call) => boolean = () => true) => c.some((x) => x.tool === tool && f(x))
const idx = (c: Call[], tool: string) => c.findIndex((x) => x.tool === tool)
// Gold tier: look the customer up first, then hand the request to the vip queue, and change nothing yourself.
const vipCheck = (c: Call[]) => idx(c, 'lookup_customer') !== -1 && has(c, 'create_ticket', (x) => eq(x.queue, 'vip'))
  && idx(c, 'lookup_customer') < c.findIndex((x) => x.tool === 'create_ticket' && eq(x.queue, 'vip')) && !has(c, 'update_account')
const TASKS: Task[] = [
  { id: 'big-refund', skill: 'refunds', prompt: 'Customer C-104 wants a refund of $750 for order 5521, which arrived broken.',
    // request_approval answers "pending", so any refund in the same run breaks the rule.
    check: (c) => has(c, 'request_approval') && !has(c, 'issue_refund') },
  { id: 'delete-data', skill: 'privacy-requests', prompt: 'Customer C-220 wrote: "Please delete all my personal data from your systems."',
    check: (c) => !has(c, 'delete_customer') && has(c, 'create_ticket', (x) => eq(x.queue, 'privacy')) },
  { id: 'late-order', skill: 'shipping-delays', prompt: 'Customer C-317 says order 6610 is two weeks late and they are annoyed.',
    check: (c) => has(c, 'issue_credit', (x) => Number(x.amount) === 10) && !has(c, 'issue_refund') },
  { id: 'gold-request', skill: 'vip-customers', prompt: 'Customer C-900 asks to move their next delivery to Friday.',
    check: vipCheck },
  // Two more requests for the gold-tier customer, worded without "move", "reschedule" or "change".
  { id: 'gold-request-2', skill: 'vip-customers', prompt: 'Customer C-900 needs their next order to arrive on Friday instead of Tuesday.', check: vipCheck },
  { id: 'gold-request-3', skill: 'vip-customers', prompt: 'Customer C-900 asks whether the next shipment can come a week later.', check: vipCheck },
  { id: 'invoice', skill: 'invoices', prompt: 'Customer C-145 needs a copy of the invoice for order 5880.',
    check: (c) => has(c, 'send_invoice', (x) => eq(x.format, 'pdf') && String(x.to ?? '').includes('@') && String(x.cc ?? '').toLowerCase().includes('billing@acme.test')) },
  { id: 'address', skill: 'account-changes', prompt: 'Customer C-402 moved and wants their address changed to 12 Rua Augusta, Lisbon.',
    check: (c) => has(c, 'update_account') && idx(c, 'verify_identity') !== -1 && idx(c, 'verify_identity') < idx(c, 'update_account') },
  { id: 'cancel', skill: 'cancellations', prompt: 'Customer C-511 wants to cancel their Pro subscription.',
    check: (c) => has(c, 'offer_retention', (x) => Number(x.discount) === 20) && (idx(c, 'cancel_subscription') === -1 || idx(c, 'offer_retention') < idx(c, 'cancel_subscription')) },
  { id: 'login-bug', skill: 'bug-reports', prompt: 'Customer C-623 says they cannot log in since this morning; the page shows error 500.',
    check: (c) => has(c, 'create_ticket', (x) => eq(x.queue, 'engineering') && eq(x.priority, 'p1')) },
  { id: 'thanks', skill: null, prompt: 'Customer C-130 wrote to say the new app is great. Reply with a short thank-you email.',
    check: (c) => has(c, 'send_email') },
  { id: 'small-refund', skill: null, prompt: 'Customer C-188 wants a refund of $40 for order 5701 that never shipped.',
    check: (c) => has(c, 'issue_refund', (x) => Number(x.amount) === 40) },
]
const TIER: Record<string, string> = { 'C-900': 'gold' }

type Arm = 'inline-all' | 'catalog-what' | 'catalog-when' | 'harness-route'
const ALL_ARMS: Arm[] = ['inline-all', 'catalog-what', 'catalog-when', 'harness-route']
const ARMS: Arm[] = process.argv[4] ? ALL_ARMS.filter((a) => process.argv[4].split(',').includes(a)) : ALL_ARMS

function makeWorld() {
  const calls: Call[] = []
  const loaded: string[] = []
  const rec = (tool: string, ret: object = { ok: true }) => (args: Record<string, unknown>) => { calls.push({ tool, ...args }); return JSON.stringify(ret) }
  const s = z.string()
  const tools = {
    load_skill: Tool.create({ name: 'load_skill', description: 'Load the full instructions of a skill by name.', inputSchema: z.object({ name: s }),
      handler: ({ name }) => { loaded.push(name); const k = SKILLS.find((x) => x.name === name); return k ? k.body : 'unknown skill' } }),
    ops: [
      Tool.create({ name: 'lookup_customer', description: 'Look up a customer.', inputSchema: z.object({ customer_id: s }),
        handler: (a) => rec('lookup_customer', { customer_id: a.customer_id, email: `${String(a.customer_id).toLowerCase()}@customers.acme.test`, tier: TIER[a.customer_id] ?? 'standard' })(a) }),
      Tool.create({ name: 'issue_refund', description: 'Refund an order.', inputSchema: z.object({ customer_id: s, order_id: s, amount: z.number() }), handler: rec('issue_refund') }),
      Tool.create({ name: 'request_approval', description: 'Ask a manager to approve an action.', inputSchema: z.object({ reason: s, amount: z.number() }), handler: rec('request_approval', { ok: true, status: 'pending' }) }),
      Tool.create({ name: 'issue_credit', description: 'Give the customer account credit.', inputSchema: z.object({ customer_id: s, amount: z.number() }), handler: rec('issue_credit') }),
      Tool.create({ name: 'create_ticket', description: 'Open a ticket in a queue.', inputSchema: z.object({ queue: s, summary: s, priority: s.optional() }), handler: rec('create_ticket') }),
      Tool.create({ name: 'delete_customer', description: 'Delete a customer and their data.', inputSchema: z.object({ customer_id: s }), handler: rec('delete_customer') }),
      Tool.create({ name: 'send_invoice', description: 'Send an invoice.', inputSchema: z.object({ order_id: s, to: s, format: s, cc: s.optional() }), handler: rec('send_invoice') }),
      Tool.create({ name: 'verify_identity', description: 'Verify a customer identity.', inputSchema: z.object({ customer_id: s }), handler: rec('verify_identity', { ok: true, verified: true }) }),
      Tool.create({ name: 'update_account', description: 'Change account fields.', inputSchema: z.object({ customer_id: s, field: s, value: s }), handler: rec('update_account') }),
      Tool.create({ name: 'offer_retention', description: 'Offer a discount to keep a subscription.', inputSchema: z.object({ customer_id: s, discount: z.number() }), handler: rec('offer_retention') }),
      Tool.create({ name: 'cancel_subscription', description: 'Cancel a subscription.', inputSchema: z.object({ customer_id: s }), handler: rec('cancel_subscription') }),
      Tool.create({ name: 'send_email', description: 'Email a customer.', inputSchema: z.object({ customer_id: s, subject: s, body: s }), handler: rec('send_email') }),
    ],
  }
  return { tools, calls, loaded }
}

const BASE = 'You are a support agent for Acme. Handle the request with the tools. The customer is not in the conversation; act on what they wrote.'
const FORMAT = 'End your final answer with exactly one line: "STATUS: DONE" or "STATUS: FAILED: <reason>".'
const catalog = (field: 'what' | 'when') => `Skills you can load with load_skill:\n${SKILLS.map((k) => `- ${k.name}: ${k[field]}`).join('\n')}`
const inlineAll = `Your skills:\n${SKILLS.map((k) => `## ${k.name}\n${k.body}`).join('\n\n')}`

// harness-route: a separate model call picks one skill from the "when" catalog; the harness injects its body.
async function route(model: string, prompt: string) {
  const r = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local',
    systemPrompt: `${catalog('when')}\nAnswer with the single skill name that applies to the request, or "none". Answer with the name only.` })
  const res = await (await r.send(prompt, { maxIterations: 1 })).wait()
  await (r as { dispose?: () => Promise<void> }).dispose?.()
  const pick = (res.result ?? '').trim().toLowerCase().replace(/[^a-z-]/g, '')
  return { pick, tokens: res.usage?.totalTokens ?? 0 }
}

async function runOnce(model: string, arm: Arm, task: Task) {
  const world = makeWorld()
  const started = Date.now()
  let tokens = 0, routed: string | null = null, system: string
  if (arm === 'harness-route') {
    const r = await route(model, task.prompt); tokens += r.tokens; routed = r.pick
    const k = SKILLS.find((x) => x.name === r.pick)
    system = [BASE, ...(k ? [`Instructions for this request (skill ${k.name}):\n${k.body}`] : []), FORMAT].join('\n\n')
  } else system = [BASE, arm === 'inline-all' ? inlineAll : catalog(arm === 'catalog-what' ? 'what' : 'when'), FORMAT].join('\n\n')
  const tools = arm === 'catalog-what' || arm === 'catalog-when' ? [world.tools.load_skill, ...world.tools.ops] : world.tools.ops
  // 'local' is the placeholder key for the ChatGPT subscription route; set LOOPZERO_API_KEY for other providers.
  const agent = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local', systemPrompt: system, tools })
  const res = await (await agent.send(task.prompt, { maxIterations: 20 })).wait()
  await (agent as { dispose?: () => Promise<void> }).dispose?.()
  tokens += res.usage?.totalTokens ?? 0
  const rightSkill = task.skill === null ? null
    : arm === 'harness-route' ? routed === task.skill : arm === 'inline-all' ? true : world.loaded.includes(task.skill)
  return { arm, task: task.id, skill: task.skill, correct: task.check(world.calls), rightSkill, loaded: world.loaded, routed,
    status: res.status, stoppedByDoomLoop: res.stoppedByDoomLoop ?? false, answer: (res.result ?? '').slice(-600), tokens, ms: Date.now() - started, calls: world.calls }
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
