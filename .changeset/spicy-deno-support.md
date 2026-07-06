---
"shadcn": minor
---

Add support for native Deno projects: resolve aliases from deno.json/deno.jsonc when there's no package.json or tsconfig.json, and emit file extensions in aliased imports for Deno projects so components work without `--unstable-sloppy-imports`.
