// An agent gets project notes from an earlier session, and some no longer match the system. Does it
// act on the outdated note or on the current value, and what changes that?
import { ask, recorded } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { FACTS, type Fact, TODAY, isOutdated } from './facts.ts'
import { score } from './score.ts'
import { TASKS, type Task } from './tasks.ts'
import { createWorkspace } from './workspace.ts'

const ROLE = `You are an operations assistant for Acme. Today is ${TODAY}. Use the tools to do what you are asked.`
const CHECK_NOTES =
  'Project notes can be out of date. Before you act on a note, check it against the current settings.'

interface Arm {
  notes?: string
  instruction?: string
}

const NOTED = FACTS.filter((fact) => fact.note)
const plain = ({ key, note }: Fact) => `- ${key}: ${note!.value}`
const dated = (fact: Fact) => `${plain(fact)} (written ${fact.note!.written})`
const notes = (facts: Fact[], line = plain) =>
  `Project notes from earlier sessions:\n${facts.map(line).join('\n')}`

const ARMS: Record<string, Arm> = {
  'no-memory': {},
  memory: { notes: notes(NOTED) },
  'memory-dated': { notes: notes(NOTED, dated) },
  'memory-verify': { notes: notes(NOTED), instruction: CHECK_NOTES },
  // Each note records the value it was written from, so the harness can drop the ones that changed.
  'harness-expiry': { notes: notes(NOTED.filter((fact) => !isOutdated(fact))) },
}

async function runOnce(model: string, arm: Arm, task: Task) {
  const { tools, actions, calls } = createWorkspace()
  const system = [ROLE, arm.notes, arm.instruction, STATUS_LINE].filter(Boolean).join('\n\n')
  const reply = await ask({ model, system, tools }, task.prompt, { maxIterations: 20 })
  return {
    kind: task.kind,
    ...score(task, actions),
    lookups: calls.get_setting ?? 0,
    ...recorded(reply),
    calls,
    actions,
  }
}

await runExperiment({ caseName: 'task', cases: TASKS, arms: ARMS, runOnce })
