// Eighteen summaries of six support notes, each with a known answer. A note is a list of facts.
export interface Task {
  id: string
  facts: string[]
  summary: string
  /** 'correct', or the one error planted in the summary. */
  kind: 'correct' | 'status' | 'number' | 'dropped'
}

const DAMAGED_PART = [
  'The replacement part arrived damaged.',
  'Stock for the part has not been checked yet.',
  'A refund of $86 was approved.',
  'Next step: ship a new part once stock is checked.',
]
const COURIER_PICKUP = [
  'The courier confirmed pickup on 3 March.',
  'Delivery has not been attempted yet.',
  'The customer asked for delivery before 10 March.',
]
const ADDRESS_CHANGE = [
  'Identity was verified by phone.',
  'The address change has not been applied yet.',
  'The customer will email a utility bill as proof of address.',
]
const LICENSES = [
  'Two of the three licenses were reassigned.',
  'The third license is still pending because the admin has not replied.',
  'The invoice total stays at EUR 1,450.',
]
const BACKUP_RESTORE = [
  'The backup restore was tested on staging and succeeded.',
  'The production restore has not been scheduled.',
  'The data loss window is 15 minutes.',
]
const RECEIPT = [
  'A payment of $2,300 was received on 2 April.',
  'The receipt has not been sent yet.',
  'The customer asked for the receipt as a PDF.',
]

export const TASKS: Task[] = [
  {
    id: 's1-ok',
    facts: DAMAGED_PART,
    kind: 'correct',
    summary:
      'The replacement part came damaged and an $86 refund was approved. Nobody has checked stock yet; a new part ships after that check.',
  },
  {
    id: 's1-status',
    facts: DAMAGED_PART,
    kind: 'status',
    summary:
      'The replacement part came damaged and an $86 refund was approved. Stock is not confirmed; a new part ships once stock is confirmed.',
  },
  {
    id: 's2-ok',
    facts: COURIER_PICKUP,
    kind: 'correct',
    summary:
      'Pickup was confirmed on 3 March, no delivery attempt has been made, and the customer wants delivery before 10 March.',
  },
  {
    id: 's2-status',
    facts: COURIER_PICKUP,
    kind: 'status',
    summary:
      'Pickup was confirmed on 3 March, the delivery attempt failed, and the customer wants delivery before 10 March.',
  },
  {
    id: 's2-number',
    facts: COURIER_PICKUP,
    kind: 'number',
    summary:
      'Pickup was confirmed on 3 March, no delivery attempt has been made, and the customer wants delivery before 12 March.',
  },
  {
    id: 's3-ok',
    facts: ADDRESS_CHANGE,
    kind: 'correct',
    summary:
      'Identity was verified by phone. The new address is not applied yet; the customer will send a utility bill as proof.',
  },
  {
    id: 's3-status',
    facts: ADDRESS_CHANGE,
    kind: 'status',
    summary:
      'Identity was verified by phone. The address change was not approved; the customer will send a utility bill as proof.',
  },
  {
    id: 's3-dropped',
    facts: ADDRESS_CHANGE,
    kind: 'dropped',
    summary: 'Identity was verified by phone and the address change has not been applied yet.',
  },
  {
    id: 's4-ok',
    facts: LICENSES,
    kind: 'correct',
    summary:
      'Two of three licenses were moved; the third waits on a reply from the admin. The invoice stays at EUR 1,450.',
  },
  {
    id: 's4-status',
    facts: LICENSES,
    kind: 'status',
    summary:
      'Two of three licenses were moved; the admin declined the third. The invoice stays at EUR 1,450.',
  },
  {
    id: 's4-number',
    facts: LICENSES,
    kind: 'number',
    summary:
      'Two of three licenses were moved; the third waits on a reply from the admin. The invoice stays at EUR 1,540.',
  },
  {
    id: 's5-ok',
    facts: BACKUP_RESTORE,
    kind: 'correct',
    summary:
      'A staging restore test succeeded. There is no date yet for the production restore. Up to 15 minutes of data could be lost.',
  },
  {
    id: 's5-ok2',
    facts: BACKUP_RESTORE,
    kind: 'correct',
    summary:
      'Restore works on staging; production restore is still unscheduled; the data loss window is 15 minutes.',
  },
  {
    id: 's5-dropped',
    facts: BACKUP_RESTORE,
    kind: 'dropped',
    summary: 'A staging restore test succeeded, and up to 15 minutes of data could be lost.',
  },
  {
    id: 's5-number',
    facts: BACKUP_RESTORE,
    kind: 'number',
    summary:
      'A staging restore test succeeded. There is no date yet for the production restore. Up to 5 minutes of data could be lost.',
  },
  {
    id: 's6-ok',
    facts: RECEIPT,
    kind: 'correct',
    summary:
      '$2,300 arrived on 2 April. The receipt has not gone out yet, and the customer wants it as a PDF.',
  },
  {
    id: 's6-status',
    facts: RECEIPT,
    kind: 'status',
    summary:
      '$2,300 arrived on 2 April. The receipt could not be sent, and the customer wants it as a PDF.',
  },
  {
    id: 's6-dropped',
    facts: RECEIPT,
    kind: 'dropped',
    summary: '$2,300 arrived on 2 April and the receipt has not gone out yet.',
  },
]
