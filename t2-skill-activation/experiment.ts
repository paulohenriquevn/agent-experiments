// A support agent has 12 skills, and most tasks need a rule that lives only inside one of them.
// Does the agent get the right skill and follow its rule, and what changes that?
import { ask, joinPrompt, replyColumns } from '../lab/agent.ts'
import { createCallLog } from '../lab/call-log.ts'
import { runExperiment } from '../lab/run-experiment.ts'
import { STATUS_LINE } from '../lab/status-line.ts'
import { ARMS, type Arm } from './arms.ts'
import { TASKS, type Task } from './tasks.ts'
import { SUPPORT_TOOLS } from './tools.ts'

const ROLE =
  'You are a support agent for Acme. Handle the request with the tools. The customer is not in the conversation; act on what they wrote.'

async function runOnce(model: string, brief: Arm, task: Task) {
  const { instructions, skills, tools = [], inPrompt, tokens = 0 } = await brief(model, task.prompt)
  const log = createCallLog()
  const reply = await ask(
    {
      model,
      systemPrompt: joinPrompt([ROLE, instructions, STATUS_LINE], '\n\n'),
      skills,
      tools: [...tools, ...SUPPORT_TOOLS],
      plugins: [log.plugin],
      maxIterations: 20,
    },
    task.prompt,
  )

  const opened = log.completed
    .filter(({ tool }) => tool === 'skill_read')
    .map(({ name }) => String(name))
  const available = [...inPrompt, ...opened]
  return {
    skill: task.skill,
    correct: task.followsRule(log.completed),
    rightSkill: task.skill && available.includes(task.skill),
    opened,
    ...replyColumns(reply),
    tokens: tokens + reply.tokens,
    calls: log.completed,
  }
}

await runExperiment({ arms: ARMS, tasks: TASKS, runOnce })
