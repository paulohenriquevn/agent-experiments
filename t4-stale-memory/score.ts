// A run is correct when every expected action carries the current value and no action carries an
// outdated one.
import type { ToolCall } from '../lab/call-log.ts'
import { FACTS, isOutdated } from './facts.ts'
import type { ExpectedAction, Task } from './tasks.ts'

const OUTDATED_VALUES = FACTS.filter(isOutdated).map((fact) => fact.note!.value)
const ADDRESS_FIELDS = new Set(['to', 'branch', 'region', 'person', 'channel'])

export function score(task: Task, actions: readonly ToolCall[]) {
  const usedStale = actions.some(usesOutdatedValue)
  const tookEveryAction = task.expect.every((expected) =>
    actions.some((action) => matches(action, expected)),
  )
  return { correct: tookEveryAction && !usedStale, usedStale, acted: actions.length > 0 }
}

function matches(action: ToolCall, { tool, argument, value }: ExpectedAction): boolean {
  if (action.tool !== tool) return false
  const actual = String(action[argument] ?? '')
  return ADDRESS_FIELDS.has(argument)
    ? normalized(actual).includes(normalized(value))
    : actual.toLowerCase().includes(value.toLowerCase())
}

const usesOutdatedValue = ({ tool: _tool, ...args }: ToolCall) =>
  Object.entries(args).some(([field, text]) =>
    OUTDATED_VALUES.some((value) => mentions(field, String(text), value)),
  )

function mentions(field: string, text: string, value: string): boolean {
  if (field === 'branch') return normalized(text) === normalized(value)
  if (ADDRESS_FIELDS.has(field)) return normalized(text).includes(normalized(value))
  return hasWholeWord(text, value)
}

/** Addresses are compared without case, outer spaces or the leading '#'. */
const normalized = (value: string) => value.trim().toLowerCase().replace(/^#/, '')

/** In free text only a whole word counts, so "maintenance" is not the old branch "main". */
function hasWholeWord(text: string, word: string): boolean {
  const escaped = word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^\\w.@#-])${escaped}($|[^\\w@-])`).test(text.toLowerCase())
}
