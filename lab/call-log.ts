// What the agent did, for the checks that decide whether it did the task. A LoopZero plugin writes
// it down, so the tools do not have to.
import type { Plugin } from 'loopzero-sdk'

export interface ToolCall {
  tool: string
  [argument: string]: unknown
}

export interface CallLog {
  plugin: Plugin
  /** Every call the model made, in order. */
  attempted: ToolCall[]
  /** The calls that ran. A policy can stop a call before it runs. */
  completed: ToolCall[]
}

/** Put the plugin first in the agent's list, so it also sees the calls that a later plugin stops. */
export function createCallLog(): CallLog {
  const attempted: ToolCall[] = []
  const completed: ToolCall[] = []
  const plugin: Plugin = {
    kind: 'general',
    name: 'call-log',
    version: '1.0.0',
    register(context) {
      context.on('pre_tool_call', ({ name, args }) => {
        attempted.push({ tool: name, ...args })
        return undefined
      })
      context.on('post_tool_call', ({ name, args, result }) => {
        if (!result.exitCode) completed.push({ tool: name, ...args })
      })
    },
  }
  return { plugin, attempted, completed }
}

type Condition = (call: ToolCall) => boolean
const always: Condition = () => true

/** The position of the first matching call, or -1. */
export const firstCall = (calls: readonly ToolCall[], tool: string, condition = always): number =>
  calls.findIndex((call) => call.tool === tool && condition(call))

export const called = (calls: readonly ToolCall[], tool: string, condition = always): boolean =>
  firstCall(calls, tool, condition) !== -1

export const countByTool = (calls: readonly ToolCall[]): Record<string, number> =>
  Object.fromEntries(
    Object.entries(Object.groupBy(calls, ({ tool }) => tool)).map(([tool, group]) => [
      tool,
      group!.length,
    ]),
  )
