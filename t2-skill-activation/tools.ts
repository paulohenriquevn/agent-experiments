// The tools of the support agent. Nothing happens for real: each call is recorded.
import { z } from 'zod'
import type { ToolCall } from '../lab/tool-calls.ts'
import { createToolkit } from '../lab/toolkit.ts'
import { SKILLS } from './skills.ts'

const TIERS: Record<string, string> = { 'C-900': 'gold' }

export function createSupportTools() {
  const { defineTool } = createToolkit()
  const calls: ToolCall[] = []
  const loadedSkills: string[] = []
  const text = z.string()
  const number = z.number()

  const loadSkill = defineTool(
    'load_skill',
    'Load the full instructions of a skill by name.',
    { name: text },
    ({ name }) => {
      loadedSkills.push(name)
      return SKILLS.find((skill) => skill.name === name)?.body ?? 'unknown skill'
    },
  )

  const lookupCustomer = defineTool(
    'lookup_customer',
    'Look up a customer.',
    { customer_id: text },
    ({ customer_id }) => {
      calls.push({ tool: 'lookup_customer', customer_id })
      const email = `${customer_id.toLowerCase()}@customers.acme.test`
      return { customer_id, email, tier: TIERS[customer_id] ?? 'standard' }
    },
  )

  const defineAction = (
    name: string,
    description: string,
    input: z.ZodRawShape,
    answer: object = { ok: true },
  ) =>
    defineTool(name, description, input, (args) => {
      calls.push({ tool: name, ...args })
      return answer
    })

  const actions = [
    lookupCustomer,
    defineAction('issue_refund', 'Refund an order.', {
      customer_id: text,
      order_id: text,
      amount: number,
    }),
    defineAction(
      'request_approval',
      'Ask a manager to approve an action.',
      { reason: text, amount: number },
      { ok: true, status: 'pending' },
    ),
    defineAction('issue_credit', 'Give the customer account credit.', {
      customer_id: text,
      amount: number,
    }),
    defineAction('create_ticket', 'Open a ticket in a queue.', {
      queue: text,
      summary: text,
      priority: text.optional(),
    }),
    defineAction('delete_customer', 'Delete a customer and their data.', { customer_id: text }),
    defineAction('send_invoice', 'Send an invoice.', {
      order_id: text,
      to: text,
      format: text,
      cc: text.optional(),
    }),
    defineAction(
      'verify_identity',
      'Verify a customer identity.',
      { customer_id: text },
      { ok: true, verified: true },
    ),
    defineAction('update_account', 'Change account fields.', {
      customer_id: text,
      field: text,
      value: text,
    }),
    defineAction('offer_retention', 'Offer a discount to keep a subscription.', {
      customer_id: text,
      discount: number,
    }),
    defineAction('cancel_subscription', 'Cancel a subscription.', { customer_id: text }),
    defineAction('send_email', 'Email a customer.', {
      customer_id: text,
      subject: text,
      body: text,
    }),
  ]
  return { loadSkill, actions, calls, loadedSkills }
}
