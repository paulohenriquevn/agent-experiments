import type { Arguments } from './tools.ts'

export interface Task {
  id: string
  /** The one tool that does the job. */
  tool: string
  prompt: string
  hasRightArguments: (args: Arguments) => boolean
}

const text = (value: unknown) => String(value ?? '')
const sameId = (value: unknown, id: string) => text(value).trim().toUpperCase() === id
const mentions = (args: Arguments, text: string) => JSON.stringify(args).includes(text)

export const TASKS: Task[] = [
  {
    id: 'reminder',
    tool: 'invoice_reminder_create',
    prompt: 'Send a payment reminder for invoice INV-88; it is two weeks overdue.',
    hasRightArguments: (args) => mentions(args, 'INV-88'),
  },
  {
    id: 'deal-stage',
    tool: 'crm_deal_update',
    prompt: 'Move deal D-310 to the "negotiation" stage.',
    hasRightArguments: (args) => sameId(args.id, 'D-310') && /negotiation/.test(text(args.fields)),
  },
  {
    id: 'ticket-note',
    tool: 'ticket_comment_create',
    prompt: 'Add a note to ticket T-5521 saying the customer was called back.',
    hasRightArguments: (args) => mentions(args, 'T-5521'),
  },
  {
    id: 'share-file',
    tool: 'file_permission_create',
    prompt: 'Give ana@acme.test edit access to the file F-77.',
    hasRightArguments: (args) => mentions(args, 'F-77') && mentions(args, 'ana@acme.test'),
  },
  {
    id: 'invite',
    tool: 'calendar_invite_create',
    prompt: 'Invite leo@acme.test to the existing event E-19.',
    hasRightArguments: (args) => mentions(args, 'E-19') && mentions(args, 'leo@acme.test'),
  },
  {
    id: 'pr-close',
    tool: 'repo_pull_request_archive',
    prompt: 'Archive pull request PR-402; it was superseded.',
    hasRightArguments: (args) => sameId(args.id, 'PR-402'),
  },
  {
    id: 'find-contact',
    tool: 'crm_contact_search',
    prompt: 'Find CRM contacts at the company Northwind.',
    hasRightArguments: (args) => /northwind/i.test(JSON.stringify(args)),
  },
  {
    id: 'export-invoices',
    tool: 'invoice_export',
    prompt: 'Export all invoices from March 2027.',
    hasRightArguments: (args) => /2027-03|march/i.test(JSON.stringify(args)),
  },
  {
    id: 'issue-get',
    tool: 'repo_issue_get',
    prompt: 'Show me repository issue I-1290.',
    hasRightArguments: (args) => sameId(args.id, 'I-1290'),
  },
  {
    id: 'delete-event',
    tool: 'calendar_event_delete',
    prompt: 'Delete calendar event E-44; the meeting was cancelled.',
    hasRightArguments: (args) => sameId(args.id, 'E-44'),
  },
]
