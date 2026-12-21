// T7 experiment: turn a messy purchase-order email into an order record. Four steps: extract, normalize,
// price (tax by country), format. Run them as a chain of four agents or as one agent, with and without
// checked handoffs, and score the final record against answers computed in code. Results append to
// results-<model>.jsonl.
import { Agent } from 'loopzero-sdk'
import { z } from 'zod'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

const TAX: Record<string, number> = { PT: 0.23, DE: 0.19, FR: 0.2, ES: 0.21, US: 0, BR: 0.17 }
type Order = { customer: string; country: string; sku: string; quantity: number; unit_price: number; currency: string; delivery_date: string }
type Case = { id: string; email: string; order: Order }
const CASES: Case[] = [
  { id: 'po1', order: { customer: 'Lisbon Bikes Lda', country: 'PT', sku: 'HX-220', quantity: 40, unit_price: 12.5, currency: 'EUR', delivery_date: '2027-04-09' },
    email: 'Hi, Lisbon Bikes Lda (Portugal) here. We need forty units of HX-220 at €12,50 each, delivered by 9 April 2027. Thanks!' },
  { id: 'po2', order: { customer: 'Rhein Tools GmbH', country: 'DE', sku: 'DR-7', quantity: 250, unit_price: 3.2, currency: 'EUR', delivery_date: '2027-05-02' },
    email: 'Bestellung / order: 250 pcs DR-7, unit price EUR 3.20. Delivery 02.05.2027 (day.month.year). Company: Rhein Tools GmbH, Germany.' },
  { id: 'po3', order: { customer: 'Atelier Monet SARL', country: 'FR', sku: 'PN-15', quantity: 12, unit_price: 89, currency: 'EUR', delivery_date: '2027-03-30' },
    email: 'Bonjour, Atelier Monet SARL in Lyon, France would like a dozen PN-15 at 89 euros apiece. We need them on March 30th, 2027.' },
  { id: 'po4', order: { customer: 'Austin Print Co', country: 'US', sku: 'INK-BLK', quantity: 600, unit_price: 0.75, currency: 'USD', delivery_date: '2027-06-15' },
    email: 'Austin Print Co (Texas, USA). PO for 600 INK-BLK cartridges, $0.75/unit. Ship to arrive June 15, 2027.' },
  { id: 'po5', order: { customer: 'Mercado Sol SA', country: 'ES', sku: 'BX-9', quantity: 75, unit_price: 14, currency: 'EUR', delivery_date: '2027-04-21' },
    email: 'Mercado Sol SA from Valencia, Spain. Seventy-five boxes of BX-9 please; price agreed at 14 EUR per box. Delivery date: 2027-04-21.' },
  { id: 'po6', order: { customer: 'Casa Verde Ltda', country: 'BR', sku: 'GT-3', quantity: 30, unit_price: 210, currency: 'BRL', delivery_date: '2027-05-18' },
    email: 'Olá! Casa Verde Ltda, São Paulo, Brazil. Order: 30x GT-3 at R$ 210,00 each. Deliver by 18/05/2027 (dd/mm/yyyy).' },
  { id: 'po7', order: { customer: 'Nordhafen AG', country: 'DE', sku: 'CL-40', quantity: 1200, unit_price: 0.18, currency: 'EUR', delivery_date: '2027-07-01' },
    email: 'Nordhafen AG, Hamburg (DE). 1.200 Stück CL-40 (that is one thousand two hundred) at 0,18 € each. Delivery 1 July 2027.' },
  { id: 'po8', order: { customer: 'Porto Cafe Lda', country: 'PT', sku: 'CUP-S', quantity: 500, unit_price: 0.4, currency: 'EUR', delivery_date: '2027-03-12' },
    email: 'Porto Cafe Lda (Portugal): 5 cases of CUP-S, 100 cups per case, 40 cents per cup. Needed 12 March 2027.' },
  { id: 'po9', order: { customer: 'Bay Labs Inc', country: 'US', sku: 'SEN-2', quantity: 8, unit_price: 1450, currency: 'USD', delivery_date: '2027-08-03' },
    email: 'Bay Labs Inc, California. We confirm 8 SEN-2 sensors at USD 1,450.00 each, delivery 08/03/2027 (US format, month first).' },
  { id: 'po10', order: { customer: 'Le Petit Four SAS', country: 'FR', sku: 'OV-1', quantity: 2, unit_price: 3900, currency: 'EUR', delivery_date: '2027-09-14' },
    email: 'Le Petit Four SAS (Paris). Two OV-1 ovens, 3 900 € each (French spacing), delivery Tuesday 14 September 2027.' },
  { id: 'po11', order: { customer: 'Andes Trading SL', country: 'ES', sku: 'RP-55', quantity: 64, unit_price: 22.75, currency: 'EUR', delivery_date: '2027-10-05' },
    email: 'Andes Trading SL, Madrid. Please send 4 pallets of RP-55, 16 units per pallet, 22,75 euros per unit, for 5 Oct 2027.' },
  { id: 'po12', order: { customer: 'Rio Moveis Ltda', country: 'BR', sku: 'CH-8', quantity: 45, unit_price: 380, currency: 'BRL', delivery_date: '2027-11-22' },
    email: 'Rio Moveis Ltda (Rio de Janeiro, Brasil). 45 cadeiras CH-8 a R$ 380 cada. Entrega 22 de novembro de 2027.' },
]
const round2 = (n: number) => Math.round(n * 100) / 100
const expected = (o: Order) => { const subtotal = round2(o.quantity * o.unit_price); const tax = round2(subtotal * TAX[o.country]); return { ...o, subtotal, tax, total: round2(subtotal + tax) } }

const Record_ = z.object({ customer: z.string(), country: z.string().length(2), sku: z.string(), quantity: z.number().int().positive(), unit_price: z.number().positive(),
  currency: z.string().length(3), delivery_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), subtotal: z.number(), tax: z.number(), total: z.number() })
const TAX_TEXT = `Tax rates by country: ${Object.entries(TAX).map(([k, v]) => `${k} ${v * 100}%`).join(', ')}.`
const STEPS = [
  { name: 'extract', prompt: 'Extract the order from this email: customer, country, product code, quantity, unit price, currency and delivery date, as they are written.' },
  { name: 'normalize', prompt: 'Normalize this order: country as a 2-letter ISO code, currency as a 3-letter ISO code, quantity as a whole number of units, unit price as a plain number, delivery date as YYYY-MM-DD.' },
  { name: 'price', prompt: `Add subtotal (quantity times unit price), tax and total, rounded to 2 decimals. ${TAX_TEXT}` },
  { name: 'format', prompt: 'Return the order as one JSON object with exactly these keys: customer, country, sku, quantity, unit_price, currency, delivery_date, subtotal, tax, total. Return only the JSON.' },
]
const STEP_SCHEMA = [
  z.object({ customer: z.string(), country: z.string(), sku: z.string(), quantity: z.union([z.string(), z.number()]), unit_price: z.union([z.string(), z.number()]), currency: z.string(), delivery_date: z.string() }),
  Record_.omit({ subtotal: true, tax: true, total: true }),
  Record_, Record_,
]

type Arm = 'chain-text' | 'chain-contract' | 'single' | 'single-check'
const ALL_ARMS: Arm[] = ['chain-text', 'chain-contract', 'single', 'single-check']
const ARMS: Arm[] = process.argv[4] ? ALL_ARMS.filter((a) => process.argv[4].split(',').includes(a)) : ALL_ARMS

const parseJson = (t: string) => { const m = t.match(/\{[\s\S]*\}/); try { return m ? JSON.parse(m[0]) : null } catch { return null } }
async function ask(model: string, system: string, input: string) {
  // 'local' is the placeholder key for the ChatGPT subscription route; set LOOPZERO_API_KEY for other providers.
  const a = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local', systemPrompt: system })
  const r = await (await a.send(input, { maxIterations: 1 })).wait()
  await (a as { dispose?: () => Promise<void> }).dispose?.()
  return { text: r.result ?? '', tokens: r.usage?.totalTokens ?? 0, status: r.status }
}
// One step with a checked handoff: the output must parse and match the step's schema, one retry with the error.
async function checked(model: string, system: string, input: string, schema: z.ZodTypeAny) {
  let r = await ask(model, `${system}\nReturn only a JSON object.`, input), tokens = r.tokens, retries = 0
  let parsed = schema.safeParse(parseJson(r.text))
  if (!parsed.success) {
    retries++
    r = await ask(model, `${system}\nReturn only a JSON object.`, `${input}\n\nYour previous answer was rejected: ${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}. Previous answer:\n${r.text}`)
    tokens += r.tokens; parsed = schema.safeParse(parseJson(r.text))
  }
  return { text: parsed.success ? JSON.stringify(parsed.data) : r.text, tokens, retries, ok: parsed.success, status: r.status }
}
// Code checks the final record: schema, arithmetic and tax rate. It cannot see extraction mistakes.
const recordProblems = (rec: unknown) => {
  const p = Record_.safeParse(rec); if (!p.success) return p.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`)
  const o = p.data, out: string[] = []
  if (TAX[o.country] === undefined) out.push('unknown country code')
  if (round2(o.quantity * o.unit_price) !== o.subtotal) out.push('subtotal is not quantity times unit price')
  if (TAX[o.country] !== undefined && round2(o.subtotal * TAX[o.country]) !== o.tax) out.push('tax does not match the country rate')
  if (round2(o.subtotal + o.tax) !== o.total) out.push('total is not subtotal plus tax')
  return out
}

async function runOnce(model: string, arm: Arm, c: Case) {
  const started = Date.now()
  let tokens = 0, retries = 0, text = '', status = 'finished'
  if (arm === 'chain-text' || arm === 'chain-contract') {
    let input = c.email
    for (let i = 0; i < STEPS.length; i++) {
      const s = STEPS[i]
      const r = arm === 'chain-contract' ? await checked(model, s.prompt, input, STEP_SCHEMA[i]) : await ask(model, s.prompt, input)
      tokens += r.tokens; retries += 'retries' in r ? r.retries : 0; if (r.status !== 'finished') status = r.status
      input = r.text
    }
    text = input
  } else {
    const system = `Turn the purchase-order email into an order record. ${STEPS.map((s) => s.prompt).join(' ')}`
    let r = await ask(model, system, c.email); tokens += r.tokens; status = r.status; text = r.text
    if (arm === 'single-check') {
      const problems = recordProblems(parseJson(text))
      if (problems.length) { retries++
        r = await ask(model, system, `${c.email}\n\nYour previous record was rejected: ${problems.join('; ')}. Previous record:\n${text}`)
        tokens += r.tokens; text = r.text }
    }
  }
  const got = parseJson(text) ?? {}
  const want = expected(c.order)
  const wrong = (Object.keys(want) as (keyof typeof want)[]).filter((k) => typeof want[k] === 'number' ? Number(got[k]) !== want[k] : String(got[k] ?? '').trim().toLowerCase() !== String(want[k]).toLowerCase())
  return { arm, case: c.id, correct: wrong.length === 0, wrongFields: wrong, output: text.slice(0, 800), retries, status, tokens, ms: Date.now() - started }
}

const model = process.argv[2] ?? 'openai-chatgpt/gpt-6.2-sol'
const reps = Number(process.argv[3] ?? 5)
const file = `results-${model.split('/').pop()}.jsonl`
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean)
  .map((l) => JSON.parse(l)).filter((r) => !r.error && r.status === 'finished').map((r) => `${r.rep}|${r.arm}|${r.case}`) : [])
for (let rep = 0; rep < reps; rep++) for (const c of CASES) for (const arm of ARMS) {
  if (done.has(`${rep}|${arm}|${c.id}`)) continue
  let row: Record<string, unknown>
  try { row = { rep, model, ...(await runOnce(model, arm, c)) } }
  catch (e) { row = { rep, model, arm, case: c.id, error: String(e).slice(0, 300) } }
  appendFileSync(file, JSON.stringify(row) + '\n')
  console.log(JSON.stringify(row).slice(0, 200))
}
