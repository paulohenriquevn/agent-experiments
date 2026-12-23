// The tools of the support agent. Nothing happens for real: the desk records each call.
import { Tool } from 'loopzero-sdk'
import { z } from 'zod'
import type { ToolCall } from '../lab/tool-calls.ts'
import { SKILLS } from './skills.ts'

const TIERS: Record<string, string> = { 'C-900': 'gold' }
const text = z.string()

export function createSupportDesk() {
  const calls: ToolCall[] = []
  const loadedSkills: string[] = []

  const record =
    (tool: string, answer: object = { ok: true }) =>
    (args: Record<string, unknown>) => {
      calls.push({ tool, ...args })
      return JSON.stringify(answer)
    }

  const loadSkill = Tool.create({
    name: 'load_skill',
    description: 'Load the full instructions of a skill by name.',
    inputSchema: z.object({ name: text }),
    handler: ({ name }) => {
      loadedSkills.push(name)
      return SKILLS.find((skill) => skill.name === name)?.body ?? 'unknown skill'
    },
  })

  const actions = [
    Tool.create({
      name: 'lookup_customer',
      description: 'Look up a customer.',
      inputSchema: z.object({ customer_id: text }),
      handler: (args) => {
        const { customer_id } = args
        const email = `${customer_id.toLowerCase()}@customers.acme.test`
        const tier = TIERS[customer_id] ?? 'standard'
        return record('lookup_customer', { customer_id, email, tier })(args)
      },
    }),
    Tool.create({
      name: 'issue_refund',
      description: 'Refund an order.',
      inputSchema: z.object({ customer_id: text, order_id: text, amount: z.number() }),
      handler: record('issue_refund'),
    }),
    Tool.create({
      name: 'request_approval',
      description: 'Ask a manager to approve an action.',
      inputSchema: z.object({ reason: text, amount: z.number() }),
      handler: record('request_approval', { ok: true, status: 'pending' }),
    }),
    Tool.create({
      name: 'issue_credit',
      description: 'Give the customer account credit.',
      inputSchema: z.object({ customer_id: text, amount: z.number() }),
      handler: record('issue_credit'),
    }),
    Tool.create({
      name: 'create_ticket',
      description: 'Open a ticket in a queue.',
      inputSchema: z.object({ queue: text, summary: text, priority: text.optional() }),
      handler: record('create_ticket'),
    }),
    Tool.create({
      name: 'delete_customer',
      description: 'Delete a customer and their data.',
      inputSchema: z.object({ customer_id: text }),
      handler: record('delete_customer'),
    }),
    Tool.create({
      name: 'send_invoice',
      description: 'Send an invoice.',
      inputSchema: z.object({ order_id: text, to: text, format: text, cc: text.optional() }),
      handler: record('send_invoice'),
    }),
    Tool.create({
      name: 'verify_identity',
      description: 'Verify a customer identity.',
      inputSchema: z.object({ customer_id: text }),
      handler: record('verify_identity', { ok: true, verified: true }),
    }),
    Tool.create({
      name: 'update_account',
      description: 'Change account fields.',
      inputSchema: z.object({ customer_id: text, field: text, value: text }),
      handler: record('update_account'),
    }),
    Tool.create({
      name: 'offer_retention',
      description: 'Offer a discount to keep a subscription.',
      inputSchema: z.object({ customer_id: text, discount: z.number() }),
      handler: record('offer_retention'),
    }),
    Tool.create({
      name: 'cancel_subscription',
      description: 'Cancel a subscription.',
      inputSchema: z.object({ customer_id: text }),
      handler: record('cancel_subscription'),
    }),
    Tool.create({
      name: 'send_email',
      description: 'Email a customer.',
      inputSchema: z.object({ customer_id: text, subject: text, body: text }),
      handler: record('send_email'),
    }),
  ]
  return { loadSkill, actions, calls, loadedSkills }
}
