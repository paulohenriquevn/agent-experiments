import type { Task } from './tasks.ts'

/** Compares a verdict with the label of the summary. */
export function score(kind: Task['kind'], passes: boolean) {
  const shouldPass = kind === 'correct'
  return {
    expected: shouldPass ? 'pass' : 'fail',
    verdict: passes ? 'pass' : 'fail',
    correct: passes === shouldPass,
    falsePass: passes && !shouldPass,
    falseFail: !passes && shouldPass,
  }
}
