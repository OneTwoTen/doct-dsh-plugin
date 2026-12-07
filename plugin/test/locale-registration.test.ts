import assert from 'node:assert/strict'
import { test } from 'node:test'

import { NS, registerDictionaries } from '../src/client/i18n.ts'
import { VI_DICTIONARIES } from '../src/client/vi-dictionaries.ts'
import { mountVietnamese } from '../src/client/vi-language-pack.ts'

/** Collect console warnings printed while `run` executes. */
function captureWarnings(run: () => void): string[] {
  const warnings: string[] = []
  const previous = console.warn
  console.warn = (...args: unknown[]) => { warnings.push(args.map(value => String(value)).join(' ')) }
  try {
    run()
  } finally {
    console.warn = previous
  }
  return warnings
}

/**
 * A stand-in locale service that rejects a duplicate `(namespace, locale)`
 * exactly as the Harness service does, plus owned disposers.
 */
function fakeLocale() {
  const owned = new Map<string, unknown>()
  const registered: string[] = []
  const register = (ns: string, localeOrDicts: string | Record<string, unknown>, dict?: unknown) => {
    const pairs: Array<[string, unknown]> = typeof localeOrDicts === 'string'
      ? [[localeOrDicts, dict]]
      : Object.entries(localeOrDicts)
    for (const [id, value] of pairs) {
      const key = `${ns}\u0000${id}`
      if (owned.has(key)) throw new Error(`locale namespace "${ns}" already has locale "${id}"`)
      owned.set(key, value)
      registered.push(key)
    }
    return () => {
      for (const [id] of pairs) owned.delete(`${ns}\u0000${id}`)
    }
  }
  const addLanguage = (input: { id: string }) => {
    const key = `\u0000locale\u0000${input.id}`
    if (owned.has(key)) throw new Error(`locale "${input.id}" is already registered`)
    owned.set(key, input)
    registered.push(key)
    return () => { owned.delete(key) }
  }
  return { bind: (_namespace: string) => (key: string) => key, register, addLanguage, registered, owned }
}

/** A context whose effects run immediately and whose disposers are collected. */
function effectContext(locale: ReturnType<typeof fakeLocale>) {
  const cleanups: Array<() => void> = []
  return {
    ctx: {
      locale,
      effect(factory: () => (() => void) | void) {
        const cleanup = factory()
        if (typeof cleanup === 'function') cleanups.push(cleanup)
        return () => {}
      },
    },
    cleanups,
  }
}

test('own dictionaries register one language at a time and are withdrawn together', () => {
  const locale = fakeLocale()
  const { ctx, cleanups } = effectContext(locale)
  registerDictionaries(ctx)
  assert.deepEqual(locale.registered, [`${NS}\u0000en`, `${NS}\u0000vi`])
  assert.equal(cleanups.length, 1)
  for (const cleanup of cleanups.splice(0)) cleanup()
  assert.equal(locale.owned.size, 0)
})

test('a retry whose earlier load already registered the namespace reuses it instead of failing', () => {
  const locale = fakeLocale()
  const { ctx } = effectContext(locale)
  registerDictionaries(ctx)

  const warnings = captureWarnings(() => { registerDictionaries(ctx) })
  assert.equal(locale.registered.length, 2, 'the retry registers nothing twice')
  assert.equal(warnings.length, 2)
  assert.match(warnings[0] ?? '', /locale en of "personalHub" is already registered/)
  assert.match(warnings[1] ?? '', /locale vi of "personalHub" is already registered/)
})

test('an unexpected registration error is rethrown after withdrawing what the call registered', () => {
  const locale = fakeLocale()
  const { ctx } = effectContext(locale)
  const register = locale.register
  let calls = 0
  locale.register = (ns: string, localeOrDicts: string | Record<string, unknown>, dict?: unknown) => {
    calls += 1
    if (calls === 2) throw new Error('locales are unavailable')
    return register(ns, localeOrDicts, dict)
  }
  assert.throws(() => { registerDictionaries(ctx) }, /locales are unavailable/)
  assert.equal(locale.owned.size, 0)
})

test('the Vietnamese pack reuses a language and dictionaries an earlier load registered', () => {
  const locale = fakeLocale()
  const { ctx, cleanups } = effectContext(locale)
  mountVietnamese(ctx)
  assert.equal(locale.registered.length, Object.keys(VI_DICTIONARIES).length + 1)
  assert.equal(cleanups.length, Object.keys(VI_DICTIONARIES).length + 1)

  const warnings = captureWarnings(() => { mountVietnamese(ctx) })
  assert.equal(warnings.length, 1, 'one summary line instead of one per registration')
  assert.match(warnings[0] ?? '', /already registered by an earlier load/)
  assert.equal(locale.registered.length, Object.keys(VI_DICTIONARIES).length + 1)
})
