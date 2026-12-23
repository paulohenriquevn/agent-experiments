// Four ways to turn the email into a record: a chain of four agents or one agent, each with and
// without a check in code.
import type { z } from 'zod'
import { type Reply, ask } from '../lab/agent.ts'
import {
  ExtractedOrder,
  NormalizedOrder,
  OrderRecord,
  TAX_RATES,
  describeIssues,
  parseJson,
  recordProblems,
} from './order-record.ts'

export interface PipelineResult {
  text: string
  tokens: number
  /** How many times a check sent an answer back. */
  retries: number
  status: string
}

export type Pipeline = (model: string, email: string) => Promise<PipelineResult>

const taxRates = Object.entries(TAX_RATES)
  .map(([country, rate]) => `${country} ${rate * 100}%`)
  .join(', ')

/** The four steps, and the shape each one hands to the next. */
const STEPS: { prompt: string; output: z.ZodType }[] = [
  {
    prompt:
      'Extract the order from this email: customer, country, product code, quantity, unit price, currency and delivery date, as they are written.',
    output: ExtractedOrder,
  },
  {
    prompt:
      'Normalize this order: country as a 2-letter ISO code, currency as a 3-letter ISO code, quantity as a whole number of units, unit price as a plain number, delivery date as YYYY-MM-DD.',
    output: NormalizedOrder,
  },
  {
    prompt: `Add subtotal (quantity times unit price), tax and total, rounded to 2 decimals. Tax rates by country: ${taxRates}.`,
    output: OrderRecord,
  },
  {
    prompt:
      'Return the order as one JSON object with exactly these keys: customer, country, sku, quantity, unit_price, currency, delivery_date, subtotal, tax, total. Return only the JSON.',
    output: OrderRecord,
  },
]
const ALL_STEPS = `Turn the purchase-order email into an order record. ${STEPS.map((step) => step.prompt).join(' ')}`

const askOnce = (model: string, system: string, input: string) =>
  ask({ model, system }, input, { maxIterations: 1 })

/** Runs the steps in order. Each one reads only what the step before it handed over. */
const chain =
  (
    runStep: (
      model: string,
      step: (typeof STEPS)[number],
      input: string,
    ) => Promise<PipelineResult>,
  ): Pipeline =>
  async (model, email) => {
    const result = { text: email, tokens: 0, retries: 0, status: 'finished' }
    for (const step of STEPS) {
      const output = await runStep(model, step, result.text)
      result.text = output.text
      result.tokens += output.tokens
      result.retries += output.retries
      if (output.status !== 'finished') result.status = output.status
    }
    return result
  }

const withoutRetries = ({ text, tokens, status }: Reply) => ({ text, tokens, status, retries: 0 })

const chainText = chain(async (model, step, input) =>
  withoutRetries(await askOnce(model, step.prompt, input)),
)

/** The output of each step has to match its schema. One retry, with the errors. */
const chainContract = chain(async (model, step, input) => {
  const system = `${step.prompt}\nReturn only a JSON object.`
  const first = await askOnce(model, system, input)
  const firstCheck = step.output.safeParse(parseJson(first.text))
  if (firstCheck.success) return { ...withoutRetries(first), text: JSON.stringify(firstCheck.data) }

  const rejection = `Your previous answer was rejected: ${describeIssues(firstCheck.error).join('; ')}. Previous answer:\n${first.text}`
  const second = await askOnce(model, system, `${input}\n\n${rejection}`)
  const secondCheck = step.output.safeParse(parseJson(second.text))
  return {
    text: secondCheck.success ? JSON.stringify(secondCheck.data) : second.text,
    tokens: first.tokens + second.tokens,
    retries: 1,
    status: second.status,
  }
})

const single: Pipeline = async (model, email) =>
  withoutRetries(await askOnce(model, ALL_STEPS, email))

/** Code checks the final record. One retry, with the problems it found. */
const singleCheck: Pipeline = async (model, email) => {
  const first = await askOnce(model, ALL_STEPS, email)
  const problems = recordProblems(parseJson(first.text))
  if (problems.length === 0) return withoutRetries(first)

  const rejection = `Your previous record was rejected: ${problems.join('; ')}. Previous record:\n${first.text}`
  const second = await askOnce(model, ALL_STEPS, `${email}\n\n${rejection}`)
  return {
    text: second.text,
    tokens: first.tokens + second.tokens,
    retries: 1,
    status: first.status,
  }
}

export const PIPELINES: Record<string, Pipeline> = {
  'chain-text': chainText,
  'chain-contract': chainContract,
  single,
  'single-check': singleCheck,
}
