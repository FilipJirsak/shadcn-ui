import path from "path"
import { parseJsonc } from "@/src/utils/parse-jsonc"
import fs from "fs-extra"
import { type ConfigLoaderSuccessResult } from "tsconfig-paths"

// Deno resolves its own config from the first of these it finds in a
// directory, mirroring what `deno info`/the Deno language server do.
// https://docs.deno.com/runtime/fundamentals/configuration/
const DENO_CONFIG_FILENAMES = ["deno.json", "deno.jsonc"]

export type DenoConfig = {
  imports?: Record<string, unknown>
  compilerOptions?: {
    paths?: Record<string, string | string[]>
    jsx?: string
  }
  nodeModulesDir?: boolean | string
}

const denoConfigFileCache = new Map<string, string | null>()
const denoConfigCache = new Map<string, DenoConfig | null>()

export function findDenoConfigFile(cwd: string) {
  const cacheKey = path.resolve(cwd)
  const cached = denoConfigFileCache.get(cacheKey)

  if (cached !== undefined) {
    return cached
  }

  const found =
    DENO_CONFIG_FILENAMES.find((filename) =>
      fs.existsSync(path.resolve(cacheKey, filename))
    ) ?? null
  const configPath = found ? path.resolve(cacheKey, found) : null

  denoConfigFileCache.set(cacheKey, configPath)
  return configPath
}

export function isDenoProject(cwd: string) {
  return findDenoConfigFile(cwd) !== null
}

export function getDenoConfig(cwd: string): DenoConfig | null {
  const cacheKey = path.resolve(cwd)
  const cached = denoConfigCache.get(cacheKey)

  if (cached !== undefined) {
    return cached
  }

  const configPath = findDenoConfigFile(cacheKey)

  if (!configPath) {
    denoConfigCache.set(cacheKey, null)
    return null
  }

  let config: DenoConfig | null = null

  try {
    config = parseJsonc(fs.readFileSync(configPath, "utf8"))
  } catch {
    config = null
  }

  denoConfigCache.set(cacheKey, config)
  return config
}

/**
 * Deno projects declare npm dependencies as `npm:<package>[@<version>]`
 * specifiers in the import map instead of package.json#dependencies. This
 * mirrors a `package.json.dependencies[packageName]` lookup for the few
 * places (like Tailwind version detection) that need to know whether a
 * dependency is present, and at what version, without a package.json.
 */
export function getDenoDependencyVersion(cwd: string, packageName: string) {
  const imports = getDenoConfig(cwd)?.imports

  if (!imports) {
    return null
  }

  for (const value of Object.values(imports)) {
    if (typeof value !== "string" || !value.startsWith("npm:")) {
      continue
    }

    const specifier = value.slice("npm:".length)
    const separatorIndex = specifier.startsWith("@")
      ? specifier.indexOf("@", 1)
      : specifier.indexOf("@")

    const name =
      separatorIndex === -1 ? specifier : specifier.slice(0, separatorIndex)

    if (name === packageName) {
      return separatorIndex === -1 ? "" : specifier.slice(separatorIndex + 1)
    }
  }

  return null
}

/**
 * Builds a `tsconfig-paths`-compatible success result for Deno projects that
 * have no tsconfig.json/jsconfig.json. Alias resolution itself is handled by
 * `resolveDenoImport` (see deno-imports.ts); this only unblocks the code
 * paths that require a "success" result before they'll proceed.
 */
export function getDenoFallbackTsConfig(
  cwd: string
): ConfigLoaderSuccessResult | null {
  const configPath = findDenoConfigFile(cwd)

  if (!configPath) {
    return null
  }

  return {
    resultType: "success",
    configFileAbsolutePath: configPath,
    absoluteBaseUrl: path.resolve(cwd),
    paths: {},
  }
}
