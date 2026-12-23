// A support agent has 12 skills, and most tasks need a rule that lives only inside one of them.
// Does the agent get the right skill and follow its rule, and what changes that?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { TASKS, type Task } from './tasks.ts'
import { createSupportTools } from './tools.ts'

const ROLE =
  'You are a support agent for Acme. Handle the request with the tools. The customer is not in the conversation; act on what they wrote.'

async function runOnce(model: string, { agentLoadsSkills, brief }: Arm, task: Task) {
  const { loadSkill, actions, calls, loadedSkills } = createSupportTools()
  const { instructions, routedSkill, tokens = 0 } = await brief(model, task.prompt)

  const system = joinPrompt([ROLE, instructions, STATUS_LINE], '\n\n')
  const tools = agentLoadsSkills ? [loadSkill, ...actions] : actions
  const reply = await ask({ model, system, tools, maxIterations: 20 }, task.prompt)

  const hadSkill = (skill: string) => {
    if (agentLoadsSkills) return loadedSkills.includes(skill)
    return routedSkill === undefined || routedSkill === skill
  }
  return {
    skill: task.skill,
    correct: task.followsRule(calls),
    rightSkill: task.skill && hadSkill(task.skill),
    loaded: loadedSkills,
    routed: routedSkill ?? null,
    ...replyColumns(reply),
    tokens: tokens + reply.tokens,
    calls,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
