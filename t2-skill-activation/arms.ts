// What is compared: how the rules in the skills reach the agent.
import { type AgentOptions, Skill, SkillReadTool } from 'loopzero-sdk'
import { Classifier, ClassifierBackend } from 'loopzero-sdk/decision'
import { API_KEY, totalTokens } from '../lab/agent.ts'
import { SKILLS, type SupportSkill } from './skills.ts'

/** What the agent gets about the skills in one run. */
export interface Briefing {
  instructions?: string
  skills?: AgentOptions['skills']
  tools?: AgentOptions['tools']
  /** The skills whose text is in the prompt from the start. */
  inPrompt: string[]
  /** The tokens spent before the agent started. */
  tokens?: number
}

export type Arm = (model: string, request: string) => Briefing | Promise<Briefing>

const everySkill = SKILLS.map(({ name, body }) => `## ${name}\n${body}`).join('\n\n')

/** LoopZero lists the skills in the prompt, and the agent opens one with `skill_read`. */
const catalog = (describe: (skill: SupportSkill) => string): Arm => {
  const inline = SKILLS.map((skill) =>
    Skill.create({
      name: skill.name,
      description: describe(skill),
      instructions: skill.body,
    }),
  )
  return () => ({ skills: { inline }, tools: [SkillReadTool.create(inline)], inPrompt: [] })
}

export const ARMS: Record<string, Arm> = {
  'inline-all': () => ({
    instructions: `Your skills:\n${everySkill}`,
    inPrompt: SKILLS.map(({ name }) => name),
  }),
  'catalog-what': catalog((skill) => skill.what),
  /** The part worth copying: the catalog says when to use each skill, not what is in it. */
  'catalog-when': catalog((skill) => skill.when),
  'harness-route': routeToSkill,
}

const NO_SKILL = 'none'
const whenToUse = Object.fromEntries(SKILLS.map(({ name, when }) => [name, when]))

/** A classifier names one skill, and the harness puts its text in the prompt. */
async function routeToSkill(model: string, request: string): Promise<Briefing> {
  const router = Classifier.create({
    id: 'skill-router',
    backend: ClassifierBackend.chat({ model, apiKey: API_KEY }),
    questions: {
      skill: {
        kind: 'choice',
        question: 'Which skill applies to this request?',
        options: { ...whenToUse, [NO_SKILL]: 'No skill applies.' },
      },
    },
  })
  const { answers, usage } = await router.decide({ state: request })
  const choice = answers.skill.type === 'answer' ? answers.skill.value : NO_SKILL
  const skill = SKILLS.find(({ name }) => name === choice)
  return {
    instructions: skill && `Instructions for this request (skill ${skill.name}):\n${skill.body}`,
    inPrompt: skill ? [skill.name] : [],
    tokens: totalTokens(usage),
  }
}
