// What is compared: four ways to ask a model whether a summary keeps every fact of a support note.
import { Agent } from 'loopzero-sdk'
import { Classifier, ClassifierBackend } from 'loopzero-sdk/decision'
import { z } from 'zod'
import { API_KEY, totalTokens } from '../lab/agent.ts'
import type { Task } from './tasks.ts'

export interface Judgment {
  passes: boolean
  /** Why, in the judge's words. */
  reasons: string[]
  tokens: number
}

export type Arm = (model: string, task: Task) => Promise<Judgment>

const RUBRIC =
  'You check summaries of support notes. A summary passes only if it keeps every fact of the note with the same status, the same numbers and the same next steps, and adds nothing that is not in the note. Wording may differ.'
const STATUS_EXAMPLES =
  'Statuses must keep their meaning. Example: "stock has not been checked" (nobody looked) is not the same as "stock is not confirmed" (someone looked and has no answer), and neither is the same as "stock check failed". A summary that changes a status like this fails.'
const EVIDENCE_FIRST =
  'Before the verdict, list each sentence of the note and, next to it, quote the part of the summary that states the same fact, or write MISSING. Then decide.'
const SAME_MEANING =
  'It has to have the same meaning: same status, same numbers, same next step. Wording may differ.'

/** Asks yes or no questions, one model call each. The summary passes when every answer is yes. */
async function passesAll(
  model: string,
  questions: { question: string; instructions: string }[],
  state: Record<string, string>,
): Promise<Judgment> {
  const judge = Classifier.create({
    id: 'summary-judge',
    backend: ClassifierBackend.chat({ model, apiKey: API_KEY }),
    questions: Object.fromEntries(
      questions.map((question, index) => [
        `question-${index + 1}`,
        { kind: 'boolean' as const, ...question },
      ]),
    ),
  })
  const { answers, usage } = await judge.decide({ state })
  const verdicts = Object.values(answers)
  return {
    passes: verdicts.every((answer) => answer.type === 'answer' && answer.value === true),
    reasons: verdicts.map(({ reason }) => reason),
    tokens: totalTokens(usage),
  }
}

const wholeNote =
  (...instructions: string[]): Arm =>
  (model, { facts, summary }) =>
    passesAll(
      model,
      [{ question: 'Does the summary pass?', instructions: instructions.join('\n') }],
      { note: facts.join(' '), summary },
    )

/** One question for each fact. The summary fails if any fact is missing. */
const oneFactAtATime: Arm = (model, { facts, summary }) =>
  passesAll(
    model,
    facts.map((fact) => ({
      question: `Does the summary state this fact? ${fact}`,
      instructions: SAME_MEANING,
    })),
    { summary },
  )

/** The part worth copying: the schema puts the evidence before the verdict, so the model does too. */
const Evidence = z.object({
  evidence: z.array(
    z.object({ sentence: z.string(), quote: z.string().describe('From the summary, or MISSING') }),
  ),
  verdict: z.enum(['pass', 'fail']),
})

const evidenceFirst: Arm = async (model, { facts, summary }) => {
  const { object, usage } = await Agent.generateObject({
    model,
    apiKey: API_KEY,
    systemPrompt: `${RUBRIC}\n${EVIDENCE_FIRST}`,
    prompt: `Note: ${facts.join(' ')}\n\nSummary: ${summary}`,
    schema: Evidence,
    local: {},
    withheldBuiltinTools: ['shell'],
  })
  return {
    passes: object.verdict === 'pass',
    reasons: object.evidence.map(({ sentence, quote }) => `${sentence} -> ${quote}`),
    tokens: totalTokens(usage),
  }
}

export const ARMS: Record<string, Arm> = {
  rubric: wholeNote(RUBRIC),
  'rubric-contrast': wholeNote(RUBRIC, STATUS_EXAMPLES),
  'evidence-first': evidenceFirst,
  'per-fact': oneFactAtATime,
}
