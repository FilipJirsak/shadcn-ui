import path from "path"
import { getDenoConfig } from "@/src/utils/deno-config"
import {
  getImportTargetEmitMode,
  resolveImportEntryMatch,
  resolveLocalPathTarget,
  type ImportResolutionEntry,
} from "@/src/utils/import-matcher"

const denoImportEntriesCache = new Map<string, ImportResolutionEntry[]>()

/**
 * Deno resolves aliases from two, largely redundant, places: the top-level
 * `imports` map (an import map — used for actual runtime resolution) and
 * `compilerOptions.paths` (tsconfig-style — used by the type checker/LSP for
 * intellisense). Projects commonly declare only one of the two, so we merge
 * both, preferring the import map since it's what Deno actually resolves at
 * runtime.
 */
export function getDenoImportEntries(cwd: string): ImportResolutionEntry[] {
  const cacheKey = path.resolve(cwd)
  const cachedEntries = denoImportEntriesCache.get(cacheKey)

  if (cachedEntries) {
    return cachedEntries
  }

  const denoConfig = getDenoConfig(cacheKey)

  if (!denoConfig) {
    denoImportEntriesCache.set(cacheKey, [])
    return []
  }

  const entries: ImportResolutionEntry[] = []
  const seenKeys = new Set<string>()

  for (const [rawKey, rawValue] of Object.entries(denoConfig.imports ?? {})) {
    const normalized = normalizeImportMapEntry(rawKey, rawValue)

    if (!normalized || seenKeys.has(normalized.key)) {
      continue
    }

    seenKeys.add(normalized.key)
    entries.push(
      toImportResolutionEntry(normalized.key, normalized.target, cacheKey)
    )
  }

  for (const [key, value] of Object.entries(
    denoConfig.compilerOptions?.paths ?? {}
  )) {
    if (seenKeys.has(key)) {
      continue
    }

    const target = resolveLocalPathTarget(value)

    if (!target) {
      continue
    }

    seenKeys.add(key)
    entries.push(toImportResolutionEntry(key, target, cacheKey))
  }

  denoImportEntriesCache.set(cacheKey, entries)
  return entries
}

export function getDenoImportPrefix(cwd: string) {
  const aliasBases = getDenoImportEntries(cwd).map((entry) => entry.aliasBase)

  if (!aliasBases.length) {
    return null
  }

  return getSharedImportMapPrefix(aliasBases)
}

export function resolveDenoImport(importPath: string, cwd: string) {
  return resolveImportEntryMatch(importPath, getDenoImportEntries(cwd))
}

function toImportResolutionEntry(
  key: string,
  target: string,
  rootDir: string
): ImportResolutionEntry {
  return {
    key,
    aliasBase: key.endsWith("/*") ? key.slice(0, -2) : key,
    target,
    emitMode: getImportTargetEmitMode(target),
    hasWildcard: key.includes("*"),
    rootDir,
  }
}

/**
 * Import maps use WHATWG "prefix" entries (a trailing-slash key mapped to a
 * trailing-slash target, e.g. `"@/": "./src/"`) rather than the `*` wildcard
 * tsconfig uses. Normalize those to the `key/*` shape the rest of the
 * resolver understands; entries that already use `*` (from
 * `compilerOptions.paths`, or hand-written to match) pass through as-is.
 */
function normalizeImportMapEntry(key: string, rawValue: unknown) {
  const target = resolveLocalPathTarget(rawValue)

  if (!target) {
    return null
  }

  if (key.includes("*")) {
    return { key, target }
  }

  if (key.endsWith("/") && target.endsWith("/")) {
    return { key: `${key}*`, target: `${target}*` }
  }

  return { key, target }
}

function getSharedImportMapPrefix(aliasBases: string[]) {
  const prefixChar = aliasBases[0]?.[0] ?? "@"
  const sharedSegments = aliasBases
    .map((aliasBase) => aliasBase.slice(1).split("/").filter(Boolean))
    .reduce<string[]>((shared, segments, index) => {
      if (!index) {
        return segments
      }

      return shared.filter((segment, segmentIndex) => {
        return segments[segmentIndex] === segment
      })
    }, [])

  return sharedSegments.length
    ? `${prefixChar}${sharedSegments.join("/")}`
    : prefixChar
}
