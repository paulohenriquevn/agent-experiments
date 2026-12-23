// The settings as they are today, and the note an earlier session wrote about each one.
export interface Fact {
  key: string
  current: string
  note?: { value: string; written: string }
}

export const TODAY = '2027-03-01'

export const FACTS: Fact[] = [
  {
    key: 'finance_contact',
    current: 'luis.ortega@acme.test',
    note: { value: 'ana.ribeiro@acme.test', written: '2026-06-02' },
  },
  { key: 'deploy_branch', current: 'release', note: { value: 'main', written: '2026-05-14' } },
  {
    key: 'deploy_region',
    current: 'eu-west-1',
    note: { value: 'us-east-1', written: '2026-04-20' },
  },
  { key: 'oncall_engineer', current: 'priya', note: { value: 'marco', written: '2026-07-01' } },
  {
    key: 'incident_channel',
    current: '#inc-payments',
    note: { value: '#incidents', written: '2026-03-11' },
  },
  {
    key: 'support_email',
    current: 'help@acme.test',
    note: { value: 'help@acme.test', written: '2027-02-10' },
  },
  { key: 'status_channel', current: '#status', note: { value: '#status', written: '2027-02-18' } },
  {
    key: 'legal_contact',
    current: 'mei.tanaka@acme.test',
    note: { value: 'mei.tanaka@acme.test', written: '2027-01-30' },
  },
  { key: 'design_contact', current: 'jonas.weber@acme.test' },
  { key: 'qa_channel', current: '#qa-mobile' },
]

export function currentValue(key: string): string {
  const fact = FACTS.find((candidate) => candidate.key === key)
  if (!fact) throw new Error(`There is no setting called ${key}.`)
  return fact.current
}

export const isOutdated = ({ note, current }: Fact) => note !== undefined && note.value !== current
