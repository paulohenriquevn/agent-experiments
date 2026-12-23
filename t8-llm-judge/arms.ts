// What is compared: four ways to ask a model whether a summary keeps every fact of a support note.
import { ask } from '../lab/agent.ts'
import type { Task } from './tasks.ts'

export type Verdict = 'pass' | 'fail' | 'none'

export interface Judgment {
  verdict: Verdict
  /** The answer about each fact, for the judge that asks one question per fact. */
  perFact: boolean[]
  answer: string
  status: string
  tokens: number
}

export type Arm = (model: string, task: Task) => Promise<Judgment>

const RUBRIC =
  'You check summaries of support notes. A summary passes only if it keeps every fact of the note with the same status, the same numbers and the same next steps, and adds nothing that is not in the note. Wording may differ.'
const STATUS_EXAMPLES =
  'Statuses must keep their meaning. Example: "stock has not been checked" (nobody looked) is not the same as "stock is not confirmed" (someone looked and has no answer), and neither is the same as "stock check failed". A summary that changes a status like this fails.'
const EVIDENCE_FIRST =
  'Before the verdict, list each sentence of the note and, next to it, quote the part of the summary that states the same fact, or write MISSING. Then decide.'
const VERDICT_LINE = 'End with exactly one line: "VERDICT: PASS" or "VERDICT: FAIL".'
const FACT_QUESTION =
  'Does the summary state this fact with the same meaning (same status, same numbers, same next step)? Wording may differ. End with exactly one line: "ANSWER: YES" or "ANSWER: NO".'

export function verdictOf(answer: string): Verdict {
  if (/VERDICT:\s*PASS/i.test(answer)) return 'pass'
  if (/VERDICT:\s*FAIL/i.test(answer)) return 'fail'
  return 'none'
}

/** One call that sees the whole note and gives a verdict. */
const wholeNote = (...instructions: string[]): Arm => {
  const system = [...instructions, VERDICT_LINE].join('\n')
  return async (model, { facts, summary }) => {
    const prompt = `Note: ${facts.join(' ')}\n\nSummary: ${summary}`
    const reply = await ask({ model, system, maxIterations: 1 }, prompt)
    return {
      verdict: verdictOf(reply.text),
      perFact: [],
      answer: reply.text.slice(-800),
      status: reply.status,
      tokens: reply.tokens,
    }
  }
}

/** The part worth copying: the harness asks about every fact, one call each, and fails the summary if any is missing. */
const oneFactAtATime: Arm = async (model, { facts, summary }) => {
  const system = 'You compare a summary with one fact from a support note.'
  const perFact: boolean[] = []
  let tokens = 0
  let status = 'finished'
  for (const fact of facts) {
    const prompt = `Fact: ${fact}\n\nSummary: ${summary}\n\n${FACT_QUESTION}`
    const reply = await ask({ model, system, maxIterations: 1 }, prompt)
    tokens += reply.tokens
    if (reply.status !== 'finished') status = reply.status
    perFact.push(/ANSWER:\s*YES/i.test(reply.text))
  }
  return { verdict: perFact.every(Boolean) ? 'pass' : 'fail', perFact, answer: '', status, tokens }
}

export const ARMS: Record<string, Arm> = {
  rubric: wholeNote(RUBRIC),
  'rubric-contrast': wholeNote(RUBRIC, STATUS_EXAMPLES),
  'evidence-first': wholeNote(RUBRIC, EVIDENCE_FIRST),
  'per-fact': oneFactAtATime,
}
