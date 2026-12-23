// The tool calls an agent made, in order, for the checks that decide whether it did the task.
export interface ToolCall {
  tool: string
  [argument: string]: unknown
}

type Condition = (call: ToolCall) => boolean
const always: Condition = () => true

/** The position of the first matching call, or -1. */
export const firstCall = (calls: readonly ToolCall[], tool: string, condition = always): number =>
  calls.findIndex((call) => call.tool === tool && condition(call))

export const called = (calls: readonly ToolCall[], tool: string, condition = always): boolean =>
  firstCall(calls, tool, condition) !== -1
