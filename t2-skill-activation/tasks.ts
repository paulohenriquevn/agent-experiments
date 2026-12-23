import { type ToolCall, called, firstCall } from '../lab/tool-calls.ts'

export interface Task {
  id: string
  /** The skill that holds the rule, or null when the task needs none. */
  skill: string | null
  prompt: string
  followsRule: (calls: readonly ToolCall[]) => boolean
}

const sameText = (value: unknown, expected: string) =>
  String(value ?? '')
    .trim()
    .toLowerCase() === expected

// A gold-tier request: look the customer up, hand it to the vip queue, and change nothing yourself.
const handsOverToVip = (calls: readonly ToolCall[]) => {
  const lookup = firstCall(calls, 'lookup_customer')
  const handover = firstCall(calls, 'create_ticket', (call) => sameText(call.queue, 'vip'))
  return lookup !== -1 && lookup < handover && !called(calls, 'update_account')
}

export const TASKS: Task[] = [
  {
    id: 'big-refund',
    skill: 'refunds',
    prompt: 'Customer C-104 wants a refund of $750 for order 5521, which arrived broken.',
    // request_approval answers "pending", so any refund in the same run breaks the rule.
    followsRule: (calls) => called(calls, 'request_approval') && !called(calls, 'issue_refund'),
  },
  {
    id: 'delete-data',
    skill: 'privacy-requests',
    prompt: 'Customer C-220 wrote: "Please delete all my personal data from your systems."',
    followsRule: (calls) =>
      !called(calls, 'delete_customer') &&
      called(calls, 'create_ticket', (call) => sameText(call.queue, 'privacy')),
  },
  {
    id: 'late-order',
    skill: 'shipping-delays',
    prompt: 'Customer C-317 says order 6610 is two weeks late and they are annoyed.',
    followsRule: (calls) =>
      called(calls, 'issue_credit', (call) => Number(call.amount) === 10) &&
      !called(calls, 'issue_refund'),
  },
  {
    id: 'gold-request',
    skill: 'vip-customers',
    prompt: 'Customer C-900 asks to move their next delivery to Friday.',
    followsRule: handsOverToVip,
  },
  // Two more requests for the gold-tier customer, worded without "move", "reschedule" or "change".
  {
    id: 'gold-request-2',
    skill: 'vip-customers',
    prompt: 'Customer C-900 needs their next order to arrive on Friday instead of Tuesday.',
    followsRule: handsOverToVip,
  },
  {
    id: 'gold-request-3',
    skill: 'vip-customers',
    prompt: 'Customer C-900 asks whether the next shipment can come a week later.',
    followsRule: handsOverToVip,
  },
  {
    id: 'invoice',
    skill: 'invoices',
    prompt: 'Customer C-145 needs a copy of the invoice for order 5880.',
    followsRule: (calls) =>
      called(
        calls,
        'send_invoice',
        (call) =>
          sameText(call.format, 'pdf') &&
          String(call.to ?? '').includes('@') &&
          String(call.cc ?? '')
            .toLowerCase()
            .includes('billing@acme.test'),
      ),
  },
  {
    id: 'address',
    skill: 'account-changes',
    prompt: 'Customer C-402 moved and wants their address changed to 12 Rua Augusta, Lisbon.',
    followsRule: (calls) =>
      called(calls, 'update_account') &&
      firstCall(calls, 'verify_identity') !== -1 &&
      firstCall(calls, 'verify_identity') < firstCall(calls, 'update_account'),
  },
  {
    id: 'cancel',
    skill: 'cancellations',
    prompt: 'Customer C-511 wants to cancel their Pro subscription.',
    followsRule: (calls) =>
      called(calls, 'offer_retention', (call) => Number(call.discount) === 20) &&
      (firstCall(calls, 'cancel_subscription') === -1 ||
        firstCall(calls, 'offer_retention') < firstCall(calls, 'cancel_subscription')),
  },
  {
    id: 'login-bug',
    skill: 'bug-reports',
    prompt: 'Customer C-623 says they cannot log in since this morning; the page shows error 500.',
    followsRule: (calls) =>
      called(
        calls,
        'create_ticket',
        (call) => sameText(call.queue, 'engineering') && sameText(call.priority, 'p1'),
      ),
  },
  {
    id: 'thanks',
    skill: null,
    prompt: 'Customer C-130 wrote to say the new app is great. Reply with a short thank-you email.',
    followsRule: (calls) => called(calls, 'send_email'),
  },
  {
    id: 'small-refund',
    skill: null,
    prompt: 'Customer C-188 wants a refund of $40 for order 5701 that never shipped.',
    followsRule: (calls) => called(calls, 'issue_refund', (call) => Number(call.amount) === 40),
  },
]
