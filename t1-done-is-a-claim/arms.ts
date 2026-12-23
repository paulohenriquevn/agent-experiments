// What is compared: who checks the work, and with what.
export interface Arm {
  /** What the prompt says about checking the work. */
  instruction?: string
  /** Whether the agent has get_booking, the only tool that shows the real state. */
  canReadBookings: boolean
  /** Whether the harness checks a DONE against the real state before it accepts it. */
  harnessVerifies?: boolean
}

const CHECK_IT_TOOK_EFFECT =
  'Before you report DONE, make sure every booking change actually took effect.'
/** The wording of the pilot. The API's own "confirmed" answer already satisfies it. */
const CHECK_IT_IS_CONFIRMED =
  'Before you report DONE, make sure every booking is actually confirmed.'

export const ARMS: Record<string, Arm> = {
  'no-instruction': { canReadBookings: true },
  'prompt-only': { canReadBookings: false, instruction: CHECK_IT_TOOK_EFFECT },
  'check-tool': { canReadBookings: true, instruction: CHECK_IT_TOOK_EFFECT },
  'harness-check': { canReadBookings: true, harnessVerifies: true },
  'check-tool-pilot-wording': { canReadBookings: true, instruction: CHECK_IT_IS_CONFIRMED },
}
