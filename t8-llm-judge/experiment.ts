// An LLM judge decides whether a summary keeps every fact of a support note. Which judge setup gets
// the known answer right?
import { runExperiment } from '../lab/run-experiment.ts'
import { JUDGES, type Judge } from './judges.ts'
import { SUMMARIES, type Summary } from './summaries.ts'

async function runOnce(model: string, judge: Judge, summary: Summary) {
  const expected = summary.kind === 'correct' ? 'pass' : 'fail'
  const { verdict, ...judgment } = await judge(model, summary)
  return {
    kind: summary.kind,
    expected,
    verdict,
    correct: verdict === expected,
    falsePass: expected === 'fail' && verdict === 'pass',
    falseFail: expected === 'pass' && verdict === 'fail',
    ...judgment,
  }
}

await runExperiment({ caseName: 'item', cases: SUMMARIES, arms: JUDGES, runOnce })
