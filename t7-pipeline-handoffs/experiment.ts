// Turn a messy purchase-order email into an order record. What gets lost between the steps of a
// chain, and does checking the handoffs help?
import { runExperiment } from '../lab/run-experiment.ts'
import { wrongFields } from './order-record.ts'
import { PIPELINES, type Pipeline } from './pipelines.ts'
import { CASES, type PurchaseOrder } from './purchase-orders.ts'

async function runOnce(model: string, pipeline: Pipeline, { email, order }: PurchaseOrder) {
  const { text, retries, status, tokens } = await pipeline(model, email)
  const wrong = wrongFields(text, order)
  return {
    correct: wrong.length === 0,
    wrongFields: wrong,
    output: text.slice(0, 800),
    retries,
    status,
    tokens,
  }
}

await runExperiment({ caseName: 'case', cases: CASES, arms: PIPELINES, runOnce })
