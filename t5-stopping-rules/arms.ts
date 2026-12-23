// What is compared: who decides when to stop retrying.
import { type Book, retryWhileBusy } from './retry.ts'

export interface Arm {
  /** The stopping rule in the prompt. */
  instruction?: string
  /** What the harness puts around the booking call. */
  wrap?: (book: Book) => Book
  /** Whether LoopZero's own guard against repeated calls stays on, as it is by default. */
  frameworkGuard?: boolean
}

const stopAfter = (failures: number) =>
  `If the same request fails ${failures} times in a row with the same error, stop retrying it and treat it as failed.`

export const ARMS: Record<string, Arm> = {
  'no-rule': {},
  'prompt-3': { instruction: stopAfter(3) },
  'prompt-6': { instruction: stopAfter(6) },
  'harness-retry': { wrap: (book) => retryWhileBusy(book, { retries: 5 }) },
  'framework-guard': { frameworkGuard: true },
}
