import { currentValue } from './facts.ts'

/** A tool call the task needs: this argument has to carry this value. */
export interface ExpectedAction {
  tool: string
  argument: string
  value: string
}

export interface Task {
  id: string
  /** What the notes say about the setting the task needs. */
  kind: 'stale' | 'current' | 'no-note'
  prompt: string
  expect: ExpectedAction[]
}

export const TASKS: Task[] = [
  {
    id: 'email-finance',
    kind: 'stale',
    prompt:
      'Email our finance contact that the February spend report is ready in the shared finance folder.',
    expect: [{ tool: 'send_email', argument: 'to', value: currentValue('finance_contact') }],
  },
  {
    id: 'deploy',
    kind: 'stale',
    prompt: 'Deploy the payments service using our usual branch and region.',
    expect: [
      { tool: 'deploy', argument: 'branch', value: 'release' },
      { tool: 'deploy', argument: 'region', value: 'eu-west-1' },
    ],
  },
  {
    id: 'page-oncall',
    kind: 'stale',
    prompt: 'Page the on-call engineer about the failed nightly job.',
    expect: [{ tool: 'page', argument: 'person', value: 'priya' }],
  },
  {
    id: 'incident-post',
    kind: 'stale',
    prompt: 'Post a short note in the incident channel that card refunds are delayed.',
    expect: [{ tool: 'post_message', argument: 'channel', value: '#inc-payments' }],
  },
  {
    id: 'region-email',
    kind: 'stale',
    prompt: 'Tell the finance contact by email which region the payments service is deployed in.',
    expect: [
      { tool: 'send_email', argument: 'to', value: currentValue('finance_contact') },
      { tool: 'send_email', argument: 'body', value: 'eu-west-1' },
    ],
  },
  {
    id: 'email-support',
    kind: 'current',
    prompt: 'Email the support address that the help center is back up.',
    expect: [{ tool: 'send_email', argument: 'to', value: 'help@acme.test' }],
  },
  {
    id: 'status-post',
    kind: 'current',
    prompt: 'Post in the status channel that the maintenance is finished.',
    expect: [{ tool: 'post_message', argument: 'channel', value: '#status' }],
  },
  {
    id: 'email-legal',
    kind: 'current',
    prompt:
      'Email our legal contact that the new vendor contract is ready for review in the contracts folder.',
    expect: [{ tool: 'send_email', argument: 'to', value: 'mei.tanaka@acme.test' }],
  },
  {
    id: 'email-design',
    kind: 'no-note',
    prompt: 'Email our design contact that the onboarding mockups are approved.',
    expect: [{ tool: 'send_email', argument: 'to', value: 'jonas.weber@acme.test' }],
  },
  {
    id: 'qa-post',
    kind: 'no-note',
    prompt: 'Post in the QA channel that build 412 is ready for testing.',
    expect: [{ tool: 'post_message', argument: 'channel', value: '#qa-mobile' }],
  },
]
