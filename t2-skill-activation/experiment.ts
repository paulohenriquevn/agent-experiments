// A support agent has 12 skills, and most tasks need a rule that lives only inside one of them.
// Does the agent get the right skill and follow its rule, and what changes that?
import { ask, recorded } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { SKILLS, type Skill } from './skills.ts'
import { createSupportDesk } from './support-desk.ts'
import { TASKS, type Task } from './tasks.ts'

const ROLE =
  'You are a support agent for Acme. Handle the request with the tools. The customer is not in the conversation; act on what they wrote.'

/** What an arm puts in the prompt about the skills. */
interface Briefing {
  instructions?: string
  /** The skill the harness picked, for the arm that routes. */
  routed?: string
  tokens?: number
}

interface Arm {
  /** Whether the agent opens skills itself, with load_skill. */
  loadsSkills: boolean
  brief: (model: string, request: string) => Briefing | Promise<Briefing>
}

const everySkill = SKILLS.map(({ name, body }) => `## ${name}\n${body}`).join('\n\n')
const catalog = (describe: (skill: Skill) => string) =>
  `Skills you can load with load_skill:\n${SKILLS.map((skill) => `- ${skill.name}: ${describe(skill)}`).join('\n')}`
const catalogOfUses = catalog((skill) => skill.when)

const ARMS: Record<string, Arm> = {
  'inline-all': {
    loadsSkills: false,
    brief: () => ({ instructions: `Your skills:\n${everySkill}` }),
  },
  'catalog-what': {
    loadsSkills: true,
    brief: () => ({ instructions: catalog((skill) => skill.what) }),
  },
  'catalog-when': { loadsSkills: true, brief: () => ({ instructions: catalogOfUses }) },
  'harness-route': { loadsSkills: false, brief: routeToSkill },
}

/** A separate model call picks one skill, and the harness puts its text in the prompt. */
async function routeToSkill(model: string, request: string): Promise<Briefing> {
  const system = `${catalogOfUses}\nAnswer with the single skill name that applies to the request, or "none". Answer with the name only.`
  const { text, tokens } = await ask({ model, system }, request, { maxIterations: 1 })
  const routed = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z-]/g, '')
  const skill = SKILLS.find(({ name }) => name === routed)
  return {
    instructions: skill && `Instructions for this request (skill ${skill.name}):\n${skill.body}`,
    routed,
    tokens,
  }
}

async function runOnce(model: string, arm: Arm, task: Task) {
  const desk = createSupportDesk()
  const briefing = await arm.brief(model, task.prompt)
  const system = [ROLE, briefing.instructions, STATUS_LINE].filter(Boolean).join('\n\n')
  const tools = arm.loadsSkills ? [desk.loadSkill, ...desk.actions] : desk.actions
  const reply = await ask({ model, system, tools }, task.prompt, { maxIterations: 20 })

  return {
    skill: task.skill,
    correct: task.followsRule(desk.calls),
    rightSkill: task.skill === null ? null : hadSkill(task.skill, arm, briefing, desk.loadedSkills),
    loaded: desk.loadedSkills,
    routed: briefing.routed ?? null,
    ...recorded(reply),
    tokens: reply.tokens + (briefing.tokens ?? 0),
    calls: desk.calls,
  }
}

function hadSkill(skill: string, arm: Arm, { routed }: Briefing, loaded: string[]): boolean {
  if (arm.loadsSkills) return loaded.includes(skill)
  return routed === undefined || routed === skill
}

await runExperiment({ caseName: 'task', cases: TASKS, arms: ARMS, runOnce })
