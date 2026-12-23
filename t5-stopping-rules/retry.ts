// The part worth copying: code retries the errors that can clear, and the agent gets one final answer.
import { Retry, type RetryOptions } from 'loopzero-sdk/retry'
import { type Answer, type Slot, isBusy } from './booking-service.ts'

export type Book = (slot: Slot) => Promise<Answer>

class BusyError extends Error {}
const isBusyError = (error: unknown) => error instanceof BusyError

/** Waits longer after each busy answer. Any other answer goes straight to the agent. */
export const retryWhileBusy =
  (book: Book, { retries, ...timing }: RetryOptions & { retries: number }): Book =>
  async (slot) => {
    const attempt = async () => {
      const answer = await book(slot)
      if (isBusy(answer)) throw new BusyError()
      return answer
    }
    try {
      return await Retry.run(attempt, { ...timing, retries, isRetryable: isBusyError })
    } catch (error) {
      if (!isBusyError(error)) throw error
      return {
        ok: false,
        error: `service busy after ${retries + 1} attempts by the harness; this request will not succeed now, do not retry it`,
      }
    }
  }
