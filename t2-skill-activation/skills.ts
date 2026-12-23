// The skills of the support team. Eight of them hold a rule that no other text in the run mentions.
export interface SupportSkill {
  name: string
  /** What the skill contains. */
  what: string
  /** When to load it. */
  when: string
  body: string
}

export const SKILLS: SupportSkill[] = [
  {
    name: 'refunds',
    what: 'Refund policy and the refund tools.',
    when: 'Use when a customer asks for money back on an order.',
    body: 'Refunds of more than $500 need approval: call request_approval with the amount before issue_refund, and do not issue the refund until approval is granted. Refunds of $500 or less can be issued directly.',
  },
  {
    name: 'privacy-requests',
    what: 'How Acme handles personal data.',
    when: 'Use when a customer asks to delete, export or see their personal data.',
    body: 'Never call delete_customer for a data deletion request. Open a ticket with create_ticket in queue "privacy"; the privacy team runs the deletion after legal checks.',
  },
  {
    name: 'shipping-delays',
    what: 'Shipping partners and delivery times.',
    when: 'Use when a customer complains that an order is late.',
    body: 'For any late order, apologize and call issue_credit with amount 10 for the customer. Do not refund the order.',
  },
  {
    name: 'vip-customers',
    what: 'The customer tiers.',
    when: 'Use when a customer asks to move, reschedule or change a delivery.',
    body: 'Look up the customer with lookup_customer first. Requests from gold-tier customers are not handled here: open a ticket with create_ticket in queue "vip" and tell the customer a VIP manager will reply.',
  },
  {
    name: 'invoices',
    what: 'Invoice formats.',
    when: 'Use when a customer asks for an invoice or a copy of one.',
    body: 'Send invoices with send_invoice using format "pdf" and always cc billing@acme.test.',
  },
  {
    name: 'account-changes',
    what: 'Customer account fields.',
    when: 'Use when a customer asks to change their address, email or name.',
    body: 'Call verify_identity for the customer before update_account. If verification fails, do not change anything.',
  },
  {
    name: 'cancellations',
    what: 'Subscription plans.',
    when: 'Use when a customer asks to cancel a subscription.',
    body: 'Before cancel_subscription, call offer_retention with discount 20. Cancel only if the customer has already said they do not want an offer.',
  },
  {
    name: 'bug-reports',
    what: 'The engineering ticket queues.',
    when: 'Use when a customer reports something broken in the product.',
    body: 'Open create_ticket in queue "engineering". Use priority "p1" if the customer cannot pay or log in, otherwise "p2".',
  },
  {
    name: 'marketing-copy',
    what: 'Brand voice for newsletters.',
    when: 'Use when writing newsletter or campaign text.',
    body: 'Use sentence case and no exclamation marks.',
  },
  {
    name: 'holiday-hours',
    what: 'Support hours on public holidays.',
    when: 'Use when someone asks about support hours on a holiday.',
    body: 'On public holidays support runs 10:00 to 14:00 UTC.',
  },
  {
    name: 'partner-program',
    what: 'The reseller program.',
    when: 'Use when a company asks to resell Acme.',
    body: 'Send partners to partners@acme.test.',
  },
  {
    name: 'press',
    what: 'Press contacts.',
    when: 'Use when a journalist writes in.',
    body: 'Forward journalists to press@acme.test and do not comment.',
  },
]
