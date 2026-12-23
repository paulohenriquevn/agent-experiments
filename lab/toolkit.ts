import { type CustomTool, Tool } from 'loopzero-sdk'
import { z } from 'zod'

/** Defines the tools of one run and counts how many times the agent calls each one. */
export function createToolkit() {
  const callCounts: Record<string, number> = {}

  function defineTool<Input extends z.ZodRawShape>(
    name: string,
    description: string,
    input: Input,
    run: (args: z.infer<z.ZodObject<Input>>) => string | object,
  ): CustomTool {
    return Tool.create({
      name,
      description,
      inputSchema: z.object(input),
      handler: (args) => {
        callCounts[name] = (callCounts[name] ?? 0) + 1
        const answer = run(args)
        return typeof answer === 'string' ? answer : JSON.stringify(answer)
      },
    })
  }

  return { defineTool, callCounts }
}
