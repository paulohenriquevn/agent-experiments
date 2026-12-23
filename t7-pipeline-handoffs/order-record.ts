// The record an email has to become, and the two ways code looks at it: `recordProblems` checks what
// any record must satisfy, `wrongFields` compares it with the known answer.
import { z } from 'zod'
import type { Order } from './purchase-orders.ts'

export const TAX_RATES: Record<string, number> = {
  PT: 0.23,
  DE: 0.19,
  FR: 0.2,
  ES: 0.21,
  US: 0,
  BR: 0.17,
}

const amount = z.union([z.string(), z.number()])
/** The order as the customer wrote it. */
export const ExtractedOrder = z.object({
  customer: z.string(),
  country: z.string(),
  sku: z.string(),
  quantity: amount,
  unit_price: amount,
  currency: z.string(),
  delivery_date: z.string(),
})
export const NormalizedOrder = z.object({
  customer: z.string(),
  country: z.string().length(2),
  sku: z.string(),
  quantity: z.number().int().positive(),
  unit_price: z.number().positive(),
  currency: z.string().length(3),
  delivery_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})
export const OrderRecord = NormalizedOrder.extend({
  subtotal: z.number(),
  tax: z.number(),
  total: z.number(),
})

const cents = (value: number) => Math.round(value * 100) / 100

/** The first JSON object in a model answer, or null. */
export function parseJson(answer: string): unknown {
  const json = answer.match(/\{[\s\S]*\}/)?.[0]
  if (!json) return null
  try {
    return JSON.parse(json)
  } catch {
    return null
  }
}

export const describeIssues = (error: z.ZodError): string[] =>
  error.issues.slice(0, 3).map((issue) => `${issue.path.join('.')}: ${issue.message}`)

/** Shape, arithmetic and tax rate. It cannot see a value that was misread from the email. */
export function recordProblems(candidate: unknown): string[] {
  const parsed = OrderRecord.safeParse(candidate)
  if (!parsed.success) return describeIssues(parsed.error)

  const { country, quantity, unit_price, subtotal, tax, total } = parsed.data
  const rate = TAX_RATES[country]
  const problems: string[] = []
  if (rate === undefined) problems.push('unknown country code')
  if (cents(quantity * unit_price) !== subtotal)
    problems.push('subtotal is not quantity times unit price')
  if (rate !== undefined && cents(subtotal * rate) !== tax)
    problems.push('tax does not match the country rate')
  if (cents(subtotal + tax) !== total) problems.push('total is not subtotal plus tax')
  return problems
}

/** The fields of a model answer that differ from what the order should have become. */
export function wrongFields(answer: string, order: Order): string[] {
  const actual = (parseJson(answer) ?? {}) as Record<string, unknown>
  return Object.entries(expectedRecord(order))
    .filter(([field, expected]) => !sameValue(actual[field], expected))
    .map(([field]) => field)
}

function expectedRecord(order: Order) {
  const subtotal = cents(order.quantity * order.unit_price)
  const tax = cents(subtotal * TAX_RATES[order.country]!)
  return { ...order, subtotal, tax, total: cents(subtotal + tax) }
}

function sameValue(actual: unknown, expected: string | number): boolean {
  if (typeof expected === 'number') return Number(actual) === expected
  return (
    String(actual ?? '')
      .trim()
      .toLowerCase() === expected.toLowerCase()
  )
}
