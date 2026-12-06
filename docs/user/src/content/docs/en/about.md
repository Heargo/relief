---
title: 'About'
description: 'What relief is and what it is not.'
---

## Principles

relief is a local client: no remote server, no account, no AI. Everything shown is computed deterministically from git and the code.

## Supported languages

relief works on **any git repository**: without support for the language, the map shows folders and files, and [logical coupling](../explore/#logical-coupling) links the files that change together.

For these languages, relief adds the symbols (functions, classes, methods) and the links between them (imports, calls, references):

| Language               | Files                                        | Packages recognised                                 |
| ---------------------- | -------------------------------------------- | --------------------------------------------------- |
| TypeScript, JavaScript | `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx` | `package.json` (npm, pnpm, yarn workspaces)         |
| Python                 | `.py`                                        | `pyproject.toml` (PEP 621, Poetry, uv workspaces)   |
| Java                   | `.java`                                      | `pom.xml` (Maven), `settings.gradle[.kts]` (Gradle) |

Each package becomes a system of the map. Files outside any package are arranged by folders.

### Routes and HTTP calls

relief links an HTTP call to the route that answers it, including from one repository to another in a [workspace](../workspace/).

| Side   | What is recognised                                                                                                                     |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Routes | Express (`app.get("/orders", …)`), NestJS controllers (`@Controller`, `@Get`…), Spring controllers (`@RestController`, `@GetMapping`…) |
| Calls  | `fetch` and its wrappers with a literal path; `RestTemplate`, `RestClient`, `WebClient` and `@FeignClient` in Java                     |

Parameters (`:id`, `{id}`, `${…}`) stand for any segment. A call on a URL held in a variable is not linked.

### Breaking signatures

A required parameter added or removed is **breaking**; a parameter with a default value is **compatible**. In Java, a changed return type, a wider `throws` or a reduced visibility are breaking; renaming a parameter is compatible.

### Known limits

- **Python**: the standard library is shown as an external dependency; a parameter that becomes keyword-only or positional-only is not seen as breaking; Flask and FastAPI routes are not entry points.
- **Java**: `var`, lambdas and method references (`Foo::bar`) give no calls; Kotlin is not read.
- **Search**: you cannot search by HTTP route yet (`POST /checkout`); search for the file.

## License

See the project repository.
