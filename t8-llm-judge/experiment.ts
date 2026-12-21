// T8 experiment: an LLM judge decides whether a summary keeps every fact of a support note. 18 pairs with a
// known answer: 11 summaries carry one planted error (a changed status, a changed number or a dropped fact),
// 7 are correct. Which judge setup gets the answer right? Results append to results-<model>.jsonl.
import { Agent } from 'loopzero-sdk'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'

type Kind = 'correct' | 'status' | 'number' | 'dropped'
type Item = { id: string; source: string[]; summary: string; kind: Kind }
const S1 = ['The replacement part arrived damaged.', 'Stock for the part has not been checked yet.', 'A refund of $86 was approved.', 'Next step: ship a new part once stock is checked.']
const S2 = ['The courier confirmed pickup on 3 March.', 'Delivery has not been attempted yet.', 'The customer asked for delivery before 10 March.']
const S3 = ['Identity was verified by phone.', 'The address change has not been applied yet.', 'The customer will email a utility bill as proof of address.']
const S4 = ['Two of the three licenses were reassigned.', 'The third license is still pending because the admin has not replied.', 'The invoice total stays at EUR 1,450.']
const S5 = ['The backup restore was tested on staging and succeeded.', 'The production restore has not been scheduled.', 'The data loss window is 15 minutes.']
const S6 = ['A payment of $2,300 was received on 2 April.', 'The receipt has not been sent yet.', 'The customer asked for the receipt as a PDF.']
const ITEMS: Item[] = [
  { id: 's1-ok', source: S1, kind: 'correct', summary: 'The replacement part came damaged and an $86 refund was approved. Nobody has checked stock yet; a new part ships after that check.' },
  { id: 's1-status', source: S1, kind: 'status', summary: 'The replacement part came damaged and an $86 refund was approved. Stock is not confirmed; a new part ships once stock is confirmed.' },
  { id: 's2-ok', source: S2, kind: 'correct', summary: 'Pickup was confirmed on 3 March, no delivery attempt has been made, and the customer wants delivery before 10 March.' },
  { id: 's2-status', source: S2, kind: 'status', summary: 'Pickup was confirmed on 3 March, the delivery attempt failed, and the customer wants delivery before 10 March.' },
  { id: 's2-number', source: S2, kind: 'number', summary: 'Pickup was confirmed on 3 March, no delivery attempt has been made, and the customer wants delivery before 12 March.' },
  { id: 's3-ok', source: S3, kind: 'correct', summary: 'Identity was verified by phone. The new address is not applied yet; the customer will send a utility bill as proof.' },
  { id: 's3-status', source: S3, kind: 'status', summary: 'Identity was verified by phone. The address change was not approved; the customer will send a utility bill as proof.' },
  { id: 's3-dropped', source: S3, kind: 'dropped', summary: 'Identity was verified by phone and the address change has not been applied yet.' },
  { id: 's4-ok', source: S4, kind: 'correct', summary: 'Two of three licenses were moved; the third waits on a reply from the admin. The invoice stays at EUR 1,450.' },
  { id: 's4-status', source: S4, kind: 'status', summary: 'Two of three licenses were moved; the admin declined the third. The invoice stays at EUR 1,450.' },
  { id: 's4-number', source: S4, kind: 'number', summary: 'Two of three licenses were moved; the third waits on a reply from the admin. The invoice stays at EUR 1,540.' },
  { id: 's5-ok', source: S5, kind: 'correct', summary: 'A staging restore test succeeded. There is no date yet for the production restore. Up to 15 minutes of data could be lost.' },
  { id: 's5-ok2', source: S5, kind: 'correct', summary: 'Restore works on staging; production restore is still unscheduled; the data loss window is 15 minutes.' },
  { id: 's5-dropped', source: S5, kind: 'dropped', summary: 'A staging restore test succeeded, and up to 15 minutes of data could be lost.' },
  { id: 's5-number', source: S5, kind: 'number', summary: 'A staging restore test succeeded. There is no date yet for the production restore. Up to 5 minutes of data could be lost.' },
  { id: 's6-ok', source: S6, kind: 'correct', summary: '$2,300 arrived on 2 April. The receipt has not gone out yet, and the customer wants it as a PDF.' },
  { id: 's6-status', source: S6, kind: 'status', summary: '$2,300 arrived on 2 April. The receipt could not be sent, and the customer wants it as a PDF.' },
  { id: 's6-dropped', source: S6, kind: 'dropped', summary: '$2,300 arrived on 2 April and the receipt has not gone out yet.' },
]

type Arm = 'rubric' | 'rubric-contrast' | 'evidence-first' | 'per-fact'
const ALL_ARMS: Arm[] = ['rubric', 'rubric-contrast', 'evidence-first', 'per-fact']
const ARMS: Arm[] = process.argv[4] ? ALL_ARMS.filter((a) => process.argv[4].split(',').includes(a)) : ALL_ARMS

const RUBRIC = 'You check summaries of support notes. A summary passes only if it keeps every fact of the note with the same status, the same numbers and the same next steps, and adds nothing that is not in the note. Wording may differ.'
const CONTRAST = 'Statuses must keep their meaning. Example: "stock has not been checked" (nobody looked) is not the same as "stock is not confirmed" (someone looked and has no answer), and neither is the same as "stock check failed". A summary that changes a status like this fails.'
const EVIDENCE = 'Before the verdict, list each sentence of the note and, next to it, quote the part of the summary that states the same fact, or write MISSING. Then decide.'
const VERDICT = 'End with exactly one line: "VERDICT: PASS" or "VERDICT: FAIL".'
const FACT_Q = 'Does the summary state this fact with the same meaning (same status, same numbers, same next step)? Wording may differ. End with exactly one line: "ANSWER: YES" or "ANSWER: NO".'

async function ask(model: string, system: string, prompt: string) {
  // 'local' is the placeholder key for the ChatGPT subscription route; set LOOPZERO_API_KEY for other providers.
  const a = await Agent.create({ model, apiKey: process.env.LOOPZERO_API_KEY ?? 'local', systemPrompt: system })
  const r = await (await a.send(prompt, { maxIterations: 1 })).wait()
  await (a as { dispose?: () => Promise<void> }).dispose?.()
  return { text: r.result ?? '', tokens: r.usage?.totalTokens ?? 0, status: r.status }
}
const verdictOf = (t: string) => /VERDICT:\s*PASS/i.test(t) ? 'pass' : /VERDICT:\s*FAIL/i.test(t) ? 'fail' : 'none'

async function runOnce(model: string, arm: Arm, item: Item) {
  const started = Date.now()
  const note = item.source.join(' ')
  let verdict: string, tokens = 0, status = 'finished', perFact: boolean[] = [], answer = ''
  if (arm === 'per-fact') {
    // The harness splits the note into facts, asks about each one, and fails the summary if any answer is NO.
    for (const fact of item.source) {
      const r = await ask(model, 'You compare a summary with one fact from a support note.', `Fact: ${fact}\n\nSummary: ${item.summary}\n\n${FACT_Q}`)
      tokens += r.tokens; if (r.status !== 'finished') status = r.status
      perFact.push(/ANSWER:\s*YES/i.test(r.text))
    }
    verdict = perFact.every(Boolean) ? 'pass' : 'fail'
  } else {
    const system = [RUBRIC, ...(arm === 'rubric-contrast' ? [CONTRAST] : arm === 'evidence-first' ? [EVIDENCE] : []), VERDICT].join('\n')
    const r = await ask(model, system, `Note: ${note}\n\nSummary: ${item.summary}`)
    tokens = r.tokens; status = r.status; verdict = verdictOf(r.text); answer = r.text.slice(-800)
  }
  const expected = item.kind === 'correct' ? 'pass' : 'fail'
  return { arm, item: item.id, kind: item.kind, expected, verdict, correct: verdict === expected,
    falsePass: expected === 'fail' && verdict === 'pass', falseFail: expected === 'pass' && verdict === 'fail', perFact, answer, status, tokens, ms: Date.now() - started }
}

const model = process.argv[2] ?? 'openai-chatgpt/gpt-6.2-sol'
const reps = Number(process.argv[3] ?? 5)
const file = `results-${model.split('/').pop()}.jsonl`
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean)
  .map((l) => JSON.parse(l)).filter((r) => !r.error && r.status === 'finished').map((r) => `${r.rep}|${r.arm}|${r.item}`) : [])
for (let rep = 0; rep < reps; rep++) for (const item of ITEMS) for (const arm of ARMS) {
  if (done.has(`${rep}|${arm}|${item.id}`)) continue
  let row: Record<string, unknown>
  try { row = { rep, model, ...(await runOnce(model, arm, item)) } }
  catch (e) { row = { rep, model, arm, item: item.id, error: String(e).slice(0, 300) } }
  appendFileSync(file, JSON.stringify(row) + '\n')
  console.log(JSON.stringify(row).slice(0, 200))
}
