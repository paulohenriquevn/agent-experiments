// Turn a messy purchase-order email into an order record. What gets lost between the steps of a
// chain, and does checking the handoffs help?
import { runExperiment } from '../lab/run-experiment.ts'
import { ARMS, type Arm } from './arms.ts'
import { wrongFields } from './order-record.ts'
import { TASKS, type Task } from './tasks.ts'

async function runOnce(model: string, readOrder: Arm, { email, order }: Task) {
  const { text, tokens } = await readOrder(model, email)
  const wrong = wrongFields(text, order)
  return {
    status: 'finished',
    correct: wrong.length === 0,
    wrongFields: wrong,
    output: text.slice(0, 800),
    tokens,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, taskColumn: 'case', runOnce })
