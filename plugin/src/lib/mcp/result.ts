/**
 * Shared result and argument helpers for the MCP tools.
 *
 * Every tool answers with MCP content plus optional structured JSON; business
 * failures travel in-band as `isError: true` so the calling model can read the
 * message and retry, while protocol failures stay JSON-RPC errors.
 */
import type { McpToolResult } from './protocol.ts'

/** One invalid tool argument; the message reaches the calling model. */
export class ToolInputError extends Error {}

/** A successful tool result. */
export function textResult(text: string, structured?: unknown): McpToolResult {
  return {
    content: [{ type: 'text', text }],
    ...(structured === undefined ? {} : { structuredContent: structured }),
  }
}

/** A business failure the calling model can act on. */
export function errorResult(message: string, structured?: unknown): McpToolResult {
  return {
    content: [{ type: 'text', text: message }],
    ...(structured === undefined ? {} : { structuredContent: structured }),
    isError: true,
  }
}

/**
 * Cut one string to a budget.
 * @returns the text and whether anything was dropped.
 */
export function bounded(text: string, max: number): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false }
  return { text: `${text.slice(0, Math.max(0, max - 1))}…`, truncated: true }
}

/** One required non-blank string argument. */
export function requiredString(args: Record<string, unknown>, name: string, max = 100_000): string {
  const value = args[name]
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ToolInputError(`"${name}" must be a non-empty string`)
  }
  if (value.length > max) {
    throw new ToolInputError(`"${name}" is longer than ${max} characters`)
  }
  return value
}

/** One optional trimmed string argument. */
export function optionalString(args: Record<string, unknown>, name: string, max = 2048): string | undefined {
  const value = args[name]
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value !== 'string') throw new ToolInputError(`"${name}" must be a string`)
  const trimmed = value.trim()
  if (trimmed.length > max) throw new ToolInputError(`"${name}" is longer than ${max} characters`)
  return trimmed.length === 0 ? undefined : trimmed
}

/** One optional whole-number argument inside bounds. */
export function optionalInteger(
  args: Record<string, unknown>,
  name: string,
  options: { min: number; max: number; fallback: number },
): number {
  const value = args[name]
  if (value === undefined || value === null) return options.fallback
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ToolInputError(`"${name}" must be a number`)
  }
  return Math.min(options.max, Math.max(options.min, Math.round(value)))
}

/** One optional boolean argument. */
export function optionalBoolean(args: Record<string, unknown>, name: string, fallback: boolean): boolean {
  const value = args[name]
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'boolean') throw new ToolInputError(`"${name}" must be true or false`)
  return value
}

/** One optional list of non-blank strings. */
export function optionalStringList(
  args: Record<string, unknown>,
  name: string,
  options: { max: number; fallback: string[] },
): string[] {
  const value = args[name]
  if (value === undefined || value === null) return options.fallback
  if (!Array.isArray(value)) throw new ToolInputError(`"${name}" must be an array of strings`)
  if (value.length > options.max) throw new ToolInputError(`"${name}" has more than ${options.max} entries`)
  const list = value.map((item) => {
    if (typeof item !== 'string' || item.trim().length === 0) {
      throw new ToolInputError(`"${name}" must contain non-empty strings`)
    }
    return item.trim()
  })
  return list
}
