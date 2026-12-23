// What is compared: a chain of four agents or one agent, each with and without a check in code.
import { Agent } from 'loopzero-sdk'
import { Workflow, fn } from 'loopzero-sdk/workflow'
import type { z } from 'zod'
import { API_KEY, ask, totalTokens } from '../lab/agent.ts'
import {
  ExtractedOrder,
  NormalizedOrder,
  OrderRecord,
  TAX_RATES,
  parseJson,
  recordProblems,
} from './order-record.ts'

export interface Answer {
  text: string
  tokens: number
}

export type Arm = (model: string, email: string) => Promise<Answer>

interface Step {
  id: string
  prompt: string
  /** The shape it hands to the next step. */
  output: z.ZodType
}

const taxRates = Object.entries(TAX_RATES)
  .map(([country, rate]) => `${country} ${rate * 100}%`)
  .join(', ')

const STEPS: Step[] = [
  {
    id: 'extract',
    prompt:
      'Extract the order from this email: customer, country, product code, quantity, unit price, currency and delivery date, as they are written.',
    output: ExtractedOrder,
  },
  {
    id: 'normalize',
    prompt:
      'Normalize this order: country as a 2-letter ISO code, currency as a 3-letter ISO code, quantity as a whole number of units, unit price as a plain number, delivery date as YYYY-MM-DD.',
    output: NormalizedOrder,
  },
  {
    id: 'price',
    prompt: `Add subtotal (quantity times unit price), tax and total, rounded to 2 decimals. Tax rates by country: ${taxRates}.`,
    output: OrderRecord,
  },
  {
    id: 'format',
    prompt:
      'Return the order as one JSON object with exactly these keys: customer, country, sku, quantity, unit_price, currency, delivery_date, subtotal, tax, total. Return only the JSON.',
    output: OrderRecord,
  },
]
const ALL_STEPS = `Turn the purchase-order email into an order record. ${STEPS.map((step) => step.prompt).join(' ')}`

/** An answer that was cut short is an error, so the run is tried again and not scored. */
async function askOnce(model: string, systemPrompt: string, input: string): Promise<Answer> {
  const { text, tokens, status } = await ask({ model, systemPrompt, maxIterations: 1 }, input)
  if (status !== 'finished') throw new Error(`The model stopped with status ${status}`)
  return { text, tokens }
}

/** Runs the steps as a LoopZero workflow. Each one reads only what the step before it handed over. */
const chain =
  (runStep: (model: string, step: Step, input: string) => Promise<Answer>): Arm =>
  async (model, email) => {
    let tokens = 0
    const workflow = Workflow.create<string, string>({ name: 'purchase-order' })
    for (const step of STEPS)
      workflow.then(
        fn(step.id, async (input: string) => {
          const answer = await runStep(model, step, input)
          tokens += answer.tokens
          return answer.text
        }),
      )
    const { output, error } = await workflow.commit().run(email)
    if (output === undefined) throw new Error(`The chain failed: ${error?.message}`)
    return { text: output, tokens }
  }

const chainText = chain((model, step, input) => askOnce(model, step.prompt, input))

/** The part worth copying: each step has to hand over an object that matches its schema. */
const chainContract = chain(async (model, step, input) => {
  const { object, usage } = await Agent.generateObject({
    model,
    apiKey: API_KEY,
    systemPrompt: step.prompt,
    prompt: input,
    schema: step.output,
    maxRetries: 1,
    // An answer that never matches goes on as it is, so the run counts as wrong and not as an error.
    errorStrategy: 'return-raw',
    local: {},
    withheldBuiltinTools: ['shell'],
  })
  return { text: JSON.stringify(object), tokens: totalTokens(usage) }
})

const single: Arm = (model, email) => askOnce(model, ALL_STEPS, email)

/** Code checks the final record. One retry, with the problems it found. */
const singleCheck: Arm = async (model, email) => {
  const first = await single(model, email)
  const problems = recordProblems(parseJson(first.text))
  if (problems.length === 0) return first

  const rejection = `Your previous record was rejected: ${problems.join('; ')}. Previous record:\n${first.text}`
  const second = await single(model, `${email}\n\n${rejection}`)
  return { text: second.text, tokens: first.tokens + second.tokens }
}

export const ARMS: Record<string, Arm> = {
  'chain-text': chainText,
  'chain-contract': chainContract,
  single,
  'single-check': singleCheck,
}
