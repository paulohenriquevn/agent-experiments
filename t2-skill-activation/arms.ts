// What is compared: how the rules in the skills reach the agent.
import { ask, joinPrompt } from '../lab/agent.ts'
import { SKILLS, type Skill } from './skills.ts'

/** What the agent is told about the skills in one run. */
export interface Briefing {
  instructions?: string
  /** The skill the harness picked, in the arm that routes. */
  routedSkill?: string
  /** The tokens spent before the agent started. */
  tokens?: number
}

export interface Arm {
  /** Whether the agent opens skills itself, with load_skill. */
  agentLoadsSkills: boolean
  brief: (model: string, request: string) => Briefing | Promise<Briefing>
}

const everySkill = SKILLS.map(({ name, body }) => `## ${name}\n${body}`).join('\n\n')

const catalog = (describe: (skill: Skill) => string) => {
  const lines = SKILLS.map((skill) => `- ${skill.name}: ${describe(skill)}`)
  return `Skills you can load with load_skill:\n${lines.join('\n')}`
}
const catalogOfContents = catalog((skill) => skill.what)
/** The part worth copying: the catalog says when to use each skill, not what is in it. */
const catalogOfUses = catalog((skill) => skill.when)

export const ARMS: Record<string, Arm> = {
  'inline-all': {
    agentLoadsSkills: false,
    brief: () => ({ instructions: `Your skills:\n${everySkill}` }),
  },
  'catalog-what': {
    agentLoadsSkills: true,
    brief: () => ({ instructions: catalogOfContents }),
  },
  'catalog-when': {
    agentLoadsSkills: true,
    brief: () => ({ instructions: catalogOfUses }),
  },
  'harness-route': { agentLoadsSkills: false, brief: routeToSkill },
}

/** A separate model call names one skill, and the harness puts its text in the prompt. */
async function routeToSkill(model: string, request: string): Promise<Briefing> {
  const system = joinPrompt([
    catalogOfUses,
    'Answer with the single skill name that applies to the request, or "none". Answer with the name only.',
  ])
  const { text, tokens } = await ask({ model, system, maxIterations: 1 }, request)
  const routedSkill = text
    .trim()
    .toLowerCase()
    .replace(/[^a-z-]/g, '')
  const skill = SKILLS.find(({ name }) => name === routedSkill)
  return {
    instructions: skill && `Instructions for this request (skill ${skill.name}):\n${skill.body}`,
    routedSkill,
    tokens,
  }
}
