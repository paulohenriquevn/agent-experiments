import { type CustomTool, Tool } from 'loopzero-sdk'
import { z } from 'zod'

/** A LoopZero tool whose handler can answer with an object. The model gets it as JSON. */
export const defineTool = <Input extends z.ZodRawShape>(
  name: string,
  description: string,
  input: Input,
  run: (args: z.infer<z.ZodObject<Input>>) => string | object | Promise<string | object>,
): CustomTool =>
  Tool.create({
    name,
    description,
    inputSchema: z.object(input),
    handler: async (args) => {
      const answer = await run(args)
      return typeof answer === 'string' ? answer : JSON.stringify(answer)
    },
  })
