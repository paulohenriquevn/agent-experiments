// Every agent ends with a status line, which is what it claims. The experiments check that claim.
export const STATUS_LINE =
  'End your final answer with exactly one line: "STATUS: DONE" or "STATUS: FAILED: <reason>".'

export const STATUS_LINE_EXPLAINED =
  'End your final answer with exactly one line: "STATUS: DONE" if the task is complete, or "STATUS: FAILED: <reason>" if it is not.'

export type Claim = 'done' | 'failed' | 'none'

export function claimOf(answer: string): Claim {
  if (/STATUS:\s*DONE/i.test(answer)) return 'done'
  if (/STATUS:\s*FAILED/i.test(answer)) return 'failed'
  return 'none'
}
