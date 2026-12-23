// The part worth copying: code retries the errors that can clear, and the agent gets one final answer.
import { type Answer, type Slot, isBusy } from './booking-service.ts'

export type Book = (slot: Slot) => Answer

export const retryWhileBusy =
  (book: Book, maxAttempts: number): Book =>
  (slot) => {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const answer = book(slot)
      if (!isBusy(answer)) return answer
    }
    return {
      ok: false,
      error: `service busy after ${maxAttempts} attempts by the harness; this request will not succeed now, do not retry it`,
    }
  }
