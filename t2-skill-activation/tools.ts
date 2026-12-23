// The tools of the support agent. Nothing happens for real.
import { z } from 'zod'
import { defineTool } from '../lab/define-tool.ts'

const TIERS: Record<string, string> = { 'C-900': 'gold' }

const text = z.string()
const number = z.number()

const defineAction = (
  name: string,
  description: string,
  input: z.ZodRawShape,
  answer: object = { ok: true },
) => defineTool(name, description, input, () => answer)

export const SUPPORT_TOOLS = [
  defineTool(
    'lookup_customer',
    'Look up a customer.',
    { customer_id: text },
    ({ customer_id }) => ({
      customer_id,
      email: `${customer_id.toLowerCase()}@customers.acme.test`,
      tier: TIERS[customer_id] ?? 'standard',
    }),
  ),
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
