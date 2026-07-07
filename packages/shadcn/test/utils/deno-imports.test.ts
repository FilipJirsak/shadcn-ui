import path from "path"
import { describe, expect, test } from "vitest"

import {
  getDenoImportEntries,
  getDenoImportPrefix,
  resolveDenoImport,
} from "../../src/utils/deno-imports"

describe("getDenoImportEntries", () => {
  test("normalizes WHATWG import-map prefix entries to the wildcard shape", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-root-imports")
    expect(getDenoImportEntries(cwd)).toEqual([
      {
        key: "@/*",
        aliasBase: "@",
        target: "./src/*",
        emitMode: "preserve_extension",
        hasWildcard: true,
        rootDir: cwd,
      },
    ])
  })

  test("prefers the import map over compilerOptions.paths for the same key", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-compiler-paths")
    const entries = getDenoImportEntries(cwd)

    expect(entries).toContainEqual(
      expect.objectContaining({
        key: "@/components/*",
        target: "./src/components/*",
      })
    )
    expect(entries).not.toContainEqual(
      expect.objectContaining({ target: "./should-be-ignored/*" })
    )
  })

  test("falls back to compilerOptions.paths for keys the import map doesn't declare", () => {
    const cwd = path.resolve(__dirname, "../fixtures/deno-compiler-paths")
    const entries = getDenoImportEntries(cwd)

    expect(entries).toContainEqual(
      expect.objectContaining({
        key: "@/lib/*",
        target: "./src/lib/*",
      })
    )
  })

  test("returns an empty array when there is no Deno config", () => {
    expect(
      getDenoImportEntries(
        path.resolve(__dirname, "../fixtures/no-deno-config")
      )
    ).toEqual([])
  })
})

describe("getDenoImportPrefix", () => {
  test("derives the prefix from a bare wildcard import map entry", () => {
    expect(
      getDenoImportPrefix(
        path.resolve(__dirname, "../fixtures/deno-root-imports")
      )
    ).toBe("@")
  })

  test("derives the prefix from scoped wildcard entries", () => {
    expect(
      getDenoImportPrefix(
        path.resolve(__dirname, "../fixtures/with-deno-imports")
      )
    ).toBe("@")
  })

  test("returns null when there is no Deno config", () => {
    expect(
      getDenoImportPrefix(path.resolve(__dirname, "../fixtures/no-deno-config"))
    ).toBeNull()
  })
})

describe("resolveDenoImport", () => {
  const cwd = path.resolve(__dirname, "../fixtures/deno-root-imports")

  test("resolves a specifier through the bare wildcard entry", () => {
    expect(resolveDenoImport("@/lib/utils.ts", cwd)).toEqual({
      path: path.resolve(cwd, "src/lib/utils.ts"),
      matchedAlias: "@/*",
      matchedTarget: "./src/*",
      emitMode: "preserve_extension",
    })
  })

  test("returns null for specifiers outside the alias prefix", () => {
    expect(resolveDenoImport("react", cwd)).toBeNull()
  })
})
