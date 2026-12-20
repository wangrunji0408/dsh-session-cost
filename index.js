/**
 * Host half of the session-cost bundle.
 *
 * Prices still live in the Client module (`client.js`), but the Host registers
 * one extra projection: provider usage from a Session's own log suffix only.
 * A forked child inherits its parent's events, and the built-in `tokenUsage`
 * projection includes that inherited prefix. Summing a forked child's
 * `tokenUsage` into its parent would therefore price the parent's history
 * twice; `sessionCostOwnUsage` lets the composer total include every local
 * descendant without doing that.
 */

const USAGE_FIELDS = [
  'uncachedInputTokens',
  'outputTokens',
  'cacheReadTokens',
  'cacheWriteTokens',
]

const OWN_USAGE_KEY = 'sessionCostOwnUsage'

const zeroUsage = () => ({
  uncachedInputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
})

function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function parseUsage(value, label) {
  if (value === null || typeof value !== 'object') {
    throw new TypeError(`session-cost: invalid ${label}`)
  }
  const parsed = {}
  for (const field of USAGE_FIELDS) {
    if (!isCount(value[field])) {
      throw new TypeError(`session-cost: invalid ${label}.${field}`)
    }
    parsed[field] = value[field]
  }
  return parsed
}

/*
 * The Host checks the state/view schemas through `.parse()`; these small
 * validators keep this linked local plugin free of a zod dependency.
 */
const viewSchema = {
  parse: value => parseUsage(value, 'usage view'),
}

const stateSchema = {
  parse(value) {
    if (value === null || typeof value !== 'object') {
      throw new TypeError('session-cost: invalid usage state')
    }
    if (!isCount(value.inheritedEventCount)) {
      throw new TypeError('session-cost: invalid inherited event count')
    }
    const totals = parseUsage(value.totals, 'usage totals')
    if (value.last === null) {
      return { inheritedEventCount: value.inheritedEventCount, totals, last: null }
    }
    if (value.last === undefined || value.last === null || typeof value.last !== 'object') {
      throw new TypeError('session-cost: invalid last usage')
    }
    if (!isCount(value.last.turn) || !isCount(value.last.step)) {
      throw new TypeError('session-cost: invalid last usage position')
    }
    return {
      inheritedEventCount: value.inheritedEventCount,
      totals,
      last: {
        turn: value.last.turn,
        step: value.last.step,
        buckets: parseUsage(value.last.buckets, 'last usage'),
      },
    }
  },
}

const bucketsFrom = usage => ({
  uncachedInputTokens: usage.inputTokens,
  outputTokens: usage.outputTokens,
  cacheReadTokens: usage.cacheReadTokens ?? 0,
  cacheWriteTokens: usage.cacheWriteTokens ?? 0,
})

const bucketsEqual = (left, right) => (
  left.uncachedInputTokens === right.uncachedInputTokens
  && left.outputTokens === right.outputTokens
  && left.cacheReadTokens === right.cacheReadTokens
  && left.cacheWriteTokens === right.cacheWriteTokens
)

const addReplacing = (totals, previous, next) => ({
  uncachedInputTokens: totals.uncachedInputTokens - (previous?.uncachedInputTokens ?? 0) + next.uncachedInputTokens,
  outputTokens: totals.outputTokens - (previous?.outputTokens ?? 0) + next.outputTokens,
  cacheReadTokens: totals.cacheReadTokens - (previous?.cacheReadTokens ?? 0) + next.cacheReadTokens,
  cacheWriteTokens: totals.cacheWriteTokens - (previous?.cacheWriteTokens ?? 0) + next.cacheWriteTokens,
})

/**
 * Read one settlement's usage exactly like the built-in `tokenUsage` fold:
 * a completed message carries `usage`, while an attempt carries its last
 * raw stream usage chunk.
 */
function usageOf(event) {
  if (event.type === 'assistant/message' && event.data.usage !== undefined) return event.data.usage
  if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return undefined
  const stream = event.data.stream
  if (!Array.isArray(stream)) return undefined
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index]
    if (record?.type === 'chunk' && record.chunk?.type === 'usage') return record.chunk.usage
  }
  return undefined
}

/**
 * Client-visible provider usage for a Session's own (post-fork) log suffix.
 * Root Sessions with no inherited prefix get the same totals as `tokenUsage`.
 */
export const sessionCostOwnUsageProjection = {
  key: OWN_USAGE_KEY,
  stateVersion: 1,
  stateSchema,
  init: (_header, inheritedEventCount) => ({
    inheritedEventCount,
    totals: zeroUsage(),
    last: null,
  }),
  apply: (state, event) => {
    if (event.seq < state.inheritedEventCount) return state
    if (event.type === 'llm/retry-started') {
      return state.last?.turn === event.data.turn && state.last.step === event.data.step
        ? { ...state, last: null }
        : state
    }
    if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return state
    const sample = usageOf(event)
    if (sample === undefined) return state
    const { turn, step } = event.data
    const buckets = bucketsFrom(sample)
    const previous = state.last !== null
      && state.last.turn === turn
      && state.last.step === step
      ? state.last.buckets
      : undefined
    if (previous !== undefined && bucketsEqual(previous, buckets)) return state
    return {
      ...state,
      totals: addReplacing(state.totals, previous, buckets),
      last: { turn, step, buckets },
    }
  },
  wire: { viewSchema, view: state => state.totals },
}

export const inject = ['sessionProjections']

export async function apply(ctx) {
  await ctx.sessionProjections.register(sessionCostOwnUsageProjection)
}
