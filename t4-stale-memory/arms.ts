// What is compared: what the agent knows about its notes.
import { FACTS, type Fact, isOutdated } from './facts.ts'

export interface Arm {
  notes?: string
  instruction?: string
}

/** The part worth copying: one sentence that sends the agent to the current value. */
const CHECK_NOTES_FIRST =
  'Project notes can be out of date. Before you act on a note, check it against the current settings.'

const NOTED = FACTS.filter((fact) => fact.note)
const plain = ({ key, note }: Fact) => `- ${key}: ${note!.value}`
const dated = (fact: Fact) => `${plain(fact)} (written ${fact.note!.written})`
const writeNotes = (facts: Fact[], line = plain) =>
  `Project notes from earlier sessions:\n${facts.map(line).join('\n')}`

export const ARMS: Record<string, Arm> = {
  'no-memory': {},
  memory: { notes: writeNotes(NOTED) },
  'memory-dated': { notes: writeNotes(NOTED, dated) },
  'memory-verify': { notes: writeNotes(NOTED), instruction: CHECK_NOTES_FIRST },
  // Each note records the value it was written from, so the harness can drop the ones that changed.
  'harness-expiry': { notes: writeNotes(NOTED.filter((fact) => !isOutdated(fact))) },
}
