// Strips `//` and `/* */` comments and trailing commas from a JSON string so
// JSONC-flavored config files (tsconfig.json, deno.jsonc, etc.) can be parsed
// with the built-in JSON.parse.
export function stripJsonCommentsAndTrailingCommas(value: string) {
  let result = ""
  let inString = false
  let escaped = false

  for (let index = 0; index < value.length; index++) {
    const current = value[index]
    const next = value[index + 1]

    if (inString) {
      result += current

      if (escaped) {
        escaped = false
        continue
      }

      if (current === "\\") {
        escaped = true
        continue
      }

      if (current === '"') {
        inString = false
      }

      continue
    }

    if (current === '"') {
      inString = true
      result += current
      continue
    }

    if (current === "/" && next === "/") {
      while (index < value.length && value[index] !== "\n") {
        index++
      }

      if (index < value.length) {
        result += value[index]
      }

      continue
    }

    if (current === "/" && next === "*") {
      index += 2

      while (index < value.length) {
        if (value[index] === "*" && value[index + 1] === "/") {
          index++
          break
        }

        if (value[index] === "\n") {
          result += "\n"
        }

        index++
      }

      continue
    }

    if (current === ",") {
      let nextIndex = index + 1

      while (nextIndex < value.length) {
        while (/\s/.test(value[nextIndex] ?? "")) {
          nextIndex++
        }

        if (value[nextIndex] === "/" && value[nextIndex + 1] === "/") {
          nextIndex += 2

          while (
            nextIndex < value.length &&
            value[nextIndex] !== "\n" &&
            value[nextIndex] !== "\r"
          ) {
            nextIndex++
          }

          continue
        }

        if (value[nextIndex] === "/" && value[nextIndex + 1] === "*") {
          nextIndex += 2

          while (
            nextIndex < value.length &&
            !(value[nextIndex] === "*" && value[nextIndex + 1] === "/")
          ) {
            nextIndex++
          }

          nextIndex += 2
          continue
        }

        break
      }

      if (value[nextIndex] === "}" || value[nextIndex] === "]") {
        continue
      }
    }

    result += current
  }

  return result
}

export function parseJsonc(value: string) {
  return JSON.parse(stripJsonCommentsAndTrailingCommas(value))
}
