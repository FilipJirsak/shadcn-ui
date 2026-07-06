import path from "path"
import { describe, expect, test } from "vitest"

import {
  findDenoConfigFile,
  getDenoConfig,
  getDenoDependencyVersion,
  getDenoFallbackTsConfig,
  isDenoProject,
} from "../../src/utils/deno-config"

describe("findDenoConfigFile", () => {
  test("finds deno.json", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-json")
    expect(findDenoConfigFile(cwd)).toBe(path.join(cwd, "deno.json"))
  })

  test("finds deno.jsonc", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-jsonc")
    expect(findDenoConfigFile(cwd)).toBe(path.join(cwd, "deno.jsonc"))
  })

  test("prefers deno.json over deno.jsonc when both exist", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-both-json-jsonc")
    expect(findDenoConfigFile(cwd)).toBe(path.join(cwd, "deno.json"))
  })

  test("returns null when no Deno config exists", () => {
    const cwd = path.resolve(__dirname, "../fixtures/no-deno-config")
    expect(findDenoConfigFile(cwd)).toBeNull()
  })
})

describe("isDenoProject", () => {
  test("is true when deno.json(c) exists", () => {
    expect(
      isDenoProject(path.resolve(__dirname, "../fixtures/deno-json"))
    ).toBe(true)
  })

  test("is false when no Deno config exists", () => {
    expect(
      isDenoProject(path.resolve(__dirname, "../fixtures/no-deno-config"))
    ).toBe(false)
  })
})

describe("getDenoConfig", () => {
  test("parses deno.json", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-json")
    expect(getDenoConfig(cwd)?.imports?.["@/*"]).toBe("./src/*")
  })

  test("parses deno.jsonc with comments and trailing commas", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-jsonc")
    expect(getDenoConfig(cwd)?.imports?.["@/*"]).toBe("./src/*")
  })

  test("returns null when no Deno config exists", () => {
    expect(
      getDenoConfig(path.resolve(__dirname, "../fixtures/no-deno-config"))
    ).toBeNull()
  })
})

describe("getDenoDependencyVersion", () => {
  const cwd = path.resolve(__dirname, "../fixtures/deno-json")

  test("returns the version for a scoped npm: specifier", () => {
    expect(getDenoDependencyVersion(cwd, "@radix-ui/react-slot")).toBe("^1.1.0")
  })

  test("returns the version for an unscoped npm: specifier", () => {
    expect(getDenoDependencyVersion(cwd, "tailwindcss")).toBe("^3.4.0")
  })

  test("returns an empty string for a versionless npm: specifier", () => {
    expect(getDenoDependencyVersion(cwd, "clsx")).toBe("")
  })

  test("returns null for a dependency that isn't declared", () => {
    expect(getDenoDependencyVersion(cwd, "react")).toBeNull()
  })

  test("returns null when there is no Deno config", () => {
    expect(
      getDenoDependencyVersion(
        path.resolve(__dirname, "../fixtures/no-deno-config"),
        "tailwindcss"
      )
    ).toBeNull()
  })
})

describe("getDenoFallbackTsConfig", () => {
  test("builds a success result pointing at the Deno config file", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-json")
    expect(getDenoFallbackTsConfig(cwd)).toEqual({
      resultType: "success",
      configFileAbsolutePath: path.join(cwd, "deno.json"),
      absoluteBaseUrl: cwd,
      paths: {},
    })
  })

  test("returns null when there is no Deno config", () => {
    expect(
      getDenoFallbackTsConfig(
        path.resolve(__dirname, "../fixtures/no-deno-config")
      )
    ).toBeNull()
  })
})
