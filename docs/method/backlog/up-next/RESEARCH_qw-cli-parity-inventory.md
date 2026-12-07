---
title: qw CLI parity inventory against Wesley CLI Canon v1
status: proposed
---

# `qw` CLI parity inventory against Wesley CLI Canon `cli/v1`

This research inventory maps the implemented `qw` CLI surface in
[apps/warp/src/cli.mjs](../../../../apps/warp/src/cli.mjs),
[docs/reference/qw-cli.md](../../../reference/qw-cli.md), and
[apps/warp/test/warp-warpspace.test.mjs](../../../../apps/warp/test/warp-warpspace.test.mjs)
against Wesley CLI Canon `cli/v1` (`flyingrobots/wesley`
`docs/rfc/0001-wesley-cli.md` §3–§4).

Planned commands (`qw build`, top-level `qw doctor`, `qw update`) are out of
scope. Approving breaking deltas and authoring the `qw` GraphQL SDL contract
are tracked in follow-up tasks.

## Summary of findings

1. **All seven implemented leaf commands fit `cli/v1`'s command-path, flag,
   positional, and exclusive-group model**, including `qw warpspace sync --root`
   (expressible as `root: String! @flag(name: "--root")`).
2. **Eight behavioral deltas require an explicit decision** before SDL
   migration: `--json` vs Parley-vous default JSONL, duplicate-option refusal,
   `--flag=value` and `--switch=false` handling, standalone `--help`/`-h` and
   `--version`, `--` delimiter handling, `requireValue` dash-prefix rules,
   unknown short-flag handling (plus a dead-code `-q` bug in `qw init`), and
   `parleyMain` global flags (`--human`, `--humanize`, `--dry-run`, `--schema`).
3. **Result schemas are currently untyped wildcards** (`additionalProperties: true`
   on `RESULT_SCHEMA`), whereas `cli/v1` `@cliResult` requires explicit typed
   GraphQL output objects.
4. **Minor doc-vs-code drift exists** between `docs/reference/qw-cli.md` and
   `apps/warp/src/cli.mjs` (usage strings omit implemented flags; `--json` is a
   handler no-op; `init -q` is unreachable).

## Command and argument parity matrix

### Top-level and `parley-vous` wrapper surface

`qwTool` in `apps/warp/src/cli.mjs` delegates execution to `parleyMain` from
`parley-vous/write`.

| Surface element | Current `qw` behavior | `cli/v1` (RFC 0001 §3–§4) | Status |
| --- | --- | --- | --- |
| Tool name & version | `name: "qw"`, `version: "0.1.0"` | `@cliTool(name: "qw", version: "0.1.0", intent: ...)` (strict SemVer 2.0.0) | Parity |
| Top-level commands | `init`, `install`, `warpspace` | `init`, `install`, plus branch `warpspace` with 5 leaf commands | Parity (branch derived) |
| Missing command (`qw`) | `parleyMain` `startup.unknown_command`, exit `3` | `cli.missing_command` (`commandPrefix: ""`) | Delta (code / exit mapping) |
| Unknown command (`qw foo`) | `parleyMain` `startup.unknown_command`, exit `3` | `cli.unknown_command` (`commandPrefix: ""`, `tokenIndex: 0`) | Delta (code / exit mapping) |
| `--help` / `-h` | Intercepted by `parleyMain` `OWN_FLAGS` anywhere before first `--`; exits `0` | Standalone sole remaining token at root, branch, or leaf; mixed controls yield `cli.unexpected_control` | **Delta** |
| `--version` | Not handled; `qw --version` fails with `startup.unknown_command` (exit `3`) | Reserved root-only sole token returning tool version | **Delta** |
| `--human`, `--humanize`, `--dry-run`, `--schema` | Intercepted globally by `parleyMain` `OWN_FLAGS` anywhere before first `--` | No global options in `cli/v1` parser; adapter-owned under `--parley-vous` (§7.2) | **Delta** |

### `qw init`

Signature in `apps/warp/src/cli.mjs` (`parseInitArgs`) and
`docs/reference/qw-cli.md`:

```text
qw init <projectDir> [--profile <id>] [--manifest <path>] [--authority-root <p>]
        [--skip-generate] [--force] [--json] [-q|--quiet]
```

Note: `renderInitUsage()` omits `--authority-root`, `--skip-generate`, `--force`,
`--json`, `--quiet`, and `-q`.

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `<projectDir>` | Required positional (`positionals.length !== 1` -> `UsageError`, exit `3`) | `projectDir: String! @pos(index: 0)` | Parity |
| `--profile <id>` | Optional string flag; handler passes `null` if omitted | `profile: String @flag(name: "--profile")` (absent when omitted) | Parity (equals/dup deltas) |
| `--manifest <path>` | Optional string flag; handler passes `null` if omitted | `manifest: String @flag(name: "--manifest")` | Parity (equals/dup deltas) |
| `--authority-root <p>` | Optional string flag; handler passes `null` if omitted | `authorityRoot: String @flag(name: "--authority-root")` | Parity (equals/dup deltas) |
| `--skip-generate` | Boolean switch; handler computes `generate: !options.skipGenerate` | `skipGenerate: Boolean! = false @flag(name: "--skip-generate")` | Parity (equals/dup deltas) |
| `--force` | Boolean switch; handler computes `Boolean(options.force)` | `force: Boolean! = false @flag(name: "--force")` | Parity (equals/dup deltas) |
| `--json` | Parsed (`options.json = true`), never read by `handleInit` | Not in `cli/v1` core; requires decision | **Delta** |
| `--quiet`, `-q` | `--quiet` parsed, never read; **`-q` is dead code** because `parseInitArgs` short-circuits `!token.startsWith('--')` as positional | `quiet: Boolean! = false @flag(name: "--quiet", short: "-q")` | **Delta** (fixes `-q` bug) |
| Result schema | `qw.init.result` (`1.0.0`), `kind: "warp.init.result.v1"` | `@cliResult(id: "qw.init.result", version: "1.0.0")` | **Delta** (needs typed fields) |
| Error handling | Thrown errors caught by `reportError(run, error, 'EINIT')`, exit `1` | Handler-owned after `parseCli` | Parity |

### `qw install`

Signature in `apps/warp/src/cli.mjs` (`parseInstallArgs`) and
`docs/reference/qw-cli.md`:

```text
qw install [warpspace.toml] [--manifest <path>] [--root <dir>] [--lock <path>]
           [--allow-dirty] [--skip-sync] [--json] [-q|--quiet]
```

Note: `renderInstallUsage()` omits `--allow-dirty`, `--quiet`, and `-q`.

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `[warpspace.toml]` | Optional positional (`positionals.length > 1` -> `UsageError`); handler defaults to `'warpspace.toml'` | `manifestPos: String @pos(index: 0) @exclusive(group: "manifestSource")` | Parity (handler applies `'warpspace.toml'` fallback) |
| `--manifest <path>` | Optional string flag; mutually exclusive with positional (`UsageError` if both) | `manifestFlag: String @flag(name: "--manifest") @exclusive(group: "manifestSource")` | Parity (`cli.mutually_exclusive`) |
| `--root <dir>` | Optional string flag | `root: String @flag(name: "--root")` | Parity (equals/dup deltas) |
| `--lock <path>` | Optional string flag | `lock: String @flag(name: "--lock")` | Parity (equals/dup deltas) |
| `--allow-dirty` | Boolean switch | `allowDirty: Boolean! = false @flag(name: "--allow-dirty")` | Parity (equals/dup deltas) |
| `--skip-sync` | Boolean switch | `skipSync: Boolean! = false @flag(name: "--skip-sync")` | Parity (equals/dup deltas) |
| `--json` | Parsed (`options.json = true`), never read by `handleInstall`; doc claims `(exit code follows ok)` | Not in `cli/v1` core; requires decision | **Delta** |
| `--quiet`, `-q` | Parsed (`options.quiet = true`), never read by `handleInstall` | `quiet: Boolean! = false @flag(name: "--quiet", short: "-q")` | Parity in SDL; handler no-op |
| Result & failure | `qw.install.result` (`1.0.0`), `kind: "warp.install.result.v1"`; if `!result.ok`, emits `warpspace.install_verification` error and `run.end(1)` | `@cliResult(id: "qw.install.result", version: "1.0.0")` | **Delta** (needs typed fields) |
| Thrown error fallback | `reportError(run, error, 'qw.install_failed')`, exit `1` | Handler-owned | Parity |

### `qw warpspace` (branch)

`qw warpspace` is a branch dispatcher (`lock`, `verify`, `sync`, `doctor`,
`locate`).

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `qw warpspace` (no subcommand) | `UsageError` (`Expected a warpspace subcommand...`), exit `3` (`startup.arguments_invalid`) | `cli.missing_command` (`commandPrefix: "warpspace"`) | Delta (code / exit mapping) |
| `qw warpspace unknown` | `UsageError` (`Unknown warpspace command: ...`), exit `3` | `cli.unknown_command` (`commandPrefix: "warpspace"`, `tokenIndex: 1`) | Delta (code / exit mapping) |
| `qw warpspace --help` | `parleyMain` intercepts `--help`, runs `discovery: "help"` | Branch help for `warpspace` | Parity |

### `qw warpspace lock`

```text
qw warpspace lock <manifest.toml> [--lock <path>] [--json]
```

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `<manifest.toml>` | Required positional (`positionals.length !== 1` -> `UsageError`) | `manifest: String! @pos(index: 0)` | Parity |
| `--lock <path>` | Optional string flag | `lock: String @flag(name: "--lock")` | Parity (equals/dup deltas) |
| `--json` | Parsed, never read | Not in `cli/v1` core | **Delta** |
| Result & errors | `qw.warpspace.lock.result` (`1.0.0`), `kind: "warp.warpspace.lock.result.v1"`; fallback `warpspace.lock_failed` | `@cliResult(id: "qw.warpspace.lock.result", version: "1.0.0")` | **Delta** (needs typed fields) |

### `qw warpspace verify`

```text
qw warpspace verify <warpspace.lock.json> [--root <dir>] [--allow-dirty] [--json]
```

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `<warpspace.lock.json>` | Required positional | `lockPath: String! @pos(index: 0)` | Parity |
| `--root <dir>` | Optional string flag | `root: String @flag(name: "--root")` | Parity (equals/dup deltas) |
| `--allow-dirty` | Boolean switch | `allowDirty: Boolean! = false @flag(name: "--allow-dirty")` | Parity (equals/dup deltas) |
| `--json` | Parsed, never read | Not in `cli/v1` core | **Delta** |
| Result & errors | `qw.warpspace.verify.result` (`1.0.0`), `kind: "warp.warpspace.verify.result.v1"`; `!result.ok` emits `warpspace.verify_failed` + `run.end(1)` | `@cliResult(id: "qw.warpspace.verify.result", version: "1.0.0")` | **Delta** (needs typed fields) |

### `qw warpspace sync`

```text
qw warpspace sync <warpspace.lock.json> --root <dir> [--json]
```

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `<warpspace.lock.json>` | Required positional | `lockPath: String! @pos(index: 0)` | Parity |
| `--root <dir>` | **Required** value-taking flag (`options.root == null` -> `UsageError`) | `root: String! @flag(name: "--root")` (`cli.missing_required` if omitted) | **Parity in SDL** (diagnostic/exit delta) |
| `--json` | Parsed, never read | Not in `cli/v1` core | **Delta** |
| Result & errors | `qw.warpspace.sync.result` (`1.0.0`), `kind: "warp.warpspace.sync.result.v1"`; fallback `warpspace.sync_failed` | `@cliResult(id: "qw.warpspace.sync.result", version: "1.0.0")` | **Delta** (needs typed fields) |

### `qw warpspace doctor`

```text
qw warpspace doctor <warpspace.lock.json> [--root <dir>] [--allow-dirty] [--json]
```

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `<warpspace.lock.json>` | Required positional | `lockPath: String! @pos(index: 0)` | Parity |
| `--root <dir>` | Optional string flag | `root: String @flag(name: "--root")` | Parity (equals/dup deltas) |
| `--allow-dirty` | Boolean switch | `allowDirty: Boolean! = false @flag(name: "--allow-dirty")` | Parity (equals/dup deltas) |
| `--json` | Parsed, never read | Not in `cli/v1` core | **Delta** |
| Result & errors | `qw.warpspace.doctor.result` (`1.0.0`), `kind: "warp.warpspace.doctor.result.v1"`; `!result.ok` emits `warpspace.doctor_failed` + `run.end(1)` | `@cliResult(id: "qw.warpspace.doctor.result", version: "1.0.0")` | **Delta** (needs typed fields) |

### `qw warpspace locate`

```text
qw warpspace locate <path> [--lock <path>] [--root <dir>] [--cwd <dir>] [--basis <ref>] [--json]
```

| Item | Current `qw` | `cli/v1` mapping | Status / Delta |
| --- | --- | --- | --- |
| `<path>` | Required positional | `inputPath: String! @pos(index: 0)` | Parity |
| `--lock <path>` | Optional string flag; handler defaults to `'warpspace.lock.json'` | `lock: String @flag(name: "--lock")` (handler applies `'warpspace.lock.json'` fallback) | Parity (equals/dup deltas) |
| `--root <dir>` | Optional string flag | `root: String @flag(name: "--root")` | Parity (equals/dup deltas) |
| `--cwd <dir>` | Optional string flag | `cwd: String @flag(name: "--cwd")` | Parity (equals/dup deltas) |
| `--basis <ref>` | Optional string flag | `basis: String @flag(name: "--basis")` | Parity (equals/dup deltas) |
| `--json` | Parsed, never read | Not in `cli/v1` core | **Delta** |
| Result & errors | `qw.warpspace.locate.result` (`1.0.0`), `kind: "warp.warpspace.locate.result.v1"`; fallback `warpspace.locate_failed` | `@cliResult(id: "qw.warpspace.locate.result", version: "1.0.0")` | **Delta** (needs typed fields) |

## Behavioral deltas requiring decision

| # | Area | Current `qw` behavior | `cli/v1` behavior (RFC 0001 §3–§4) | Decision needed |
| --- | --- | --- | --- | --- |
| 1 | `--json` vs default JSONL | Accepted on all 7 commands as a no-op; `parleyMain` emits JSONL by default unless `--human` / `--humanize` is passed. | No built-in `--json`; output format is host/adapter-owned. | Drop `--json` from `qw` SDL, keep as deprecated no-op, or make `--json` explicit? |
| 2 | Duplicate options | Last-wins for value flags; idempotent `true` for switches. | Refused with `cli.duplicate_option` (including across `-q` / `--quiet`). | Accept `cli/v1` duplicate refusal? |
| 3 | `--flag=value` & `--flag=false` | Rejected as `Unknown option` for both value flags (`--root=/x`) and switches (`--quiet=false`). | `--name=value` supported for value flags; `--switch=...` (including `=false`, `=true`, `=`) rejected with `cli.unexpected_value`. | Accept `cli/v1` equals-form rules? |
| 4 | Standalone `--help` / `-h` | `parleyMain` strips `--help` / `-h` anywhere before `--`, bypassing arg validation (e.g., `qw install --help --quiet` shows help). | Standalone sole remaining token only; mixed controls yield `cli.unexpected_control`. | Align with `cli/v1` standalone help (or adjust `--parley-vous` adapter)? |
| 5 | Standalone `--version` | Unimplemented (`qw --version` exits `3` with `startup.unknown_command`). | Reserved root-only sole token returning tool version (`0.1.0` or `1.0.0`). | Adopt `cli/v1` `--version` at root? |
| 6 | `--` delimiter | `parleyMain` strips the first `--` before `parseInvocation`; subsequent `--foo` tokens are still parsed as options. | `--` disables option scanning for all remaining tokens (e.g. `install -- --quiet` sets positional to `"--quiet"`). | Accept `cli/v1` `--` semantics? |
| 7 | `requireValue` and dash tokens | `requireValue` rejects `value.startsWith('-')` (so `-` is rejected); `parseInitArgs`, `parseWarpspaceArgs`, and `parseWarpspaceLocateArgs` treat unknown `-x` as a positional (and `init -q` is dead code). | `-` is a valid scalar value; any other `-...` token before `--` is an option (`cli.unknown_option` or `cli.missing_value`, except negative `Int` positionals). | Accept `cli/v1` dash-token rules (and fix `init -q`)? |
| 8 | Exit codes & error codes | `UsageError` and command-resolution errors go through `parleyMain` `fail()` -> `startup.*` on stderr, exit `3`. Handler errors -> `run.end(1)`, exit `1`. | `parseCli` is total and returns `cli.*` structured diagnostics; adapter maps to exit status. | Preserve exit `3` for `cli.*` parse failures in Parley-vous adapter or standardize exit `2`/`1`? |
| 9 | Result schemas (`@cliResult`) | `RESULT_SCHEMA` uses `additionalProperties: true`; payloads contain nested objects and nullable fields (`basisLocator`, `sync`). | `@cliResult` requires explicit GraphQL output types. | Author full GraphQL output types for all 7 results? |

## Test-observed invocation patterns

Every CLI invocation pattern exercised in
[apps/warp/test/warp-warpspace.test.mjs](../../../../apps/warp/test/warp-warpspace.test.mjs):

- `qw warpspace verify <lockPath> --root <syncRoot> --json` -> exit `1` on dirty worktree, `result.ok === false`, `result.issues` populated.
- `qw install <manifestPath> --json` -> exit `0`, emits `lock`, syncs repos, writes `.devcontainer/devcontainer.json`, verifies.
- `qw install <manifestPath>` (invalid runtime config) -> exit `1`, error message on `stderr`.
- `qw install <manifestPath> --skip-sync` -> exit `1` when checkouts missing, `error.code === "warpspace.install_verification"`, `result.ok === false`.
- `qw install <missing.toml> --json` -> exit `1`, `error.event === "error"`, `error.code === "qw.ewarpspace_manifest_not_found"`.
- `qw --help`, `qw install --help`, `qw warpspace lock --help` -> exit `0`, empty `stderr`.
- `qw init demo-app --manifest` -> exit `3`, `stderr` matches `/Missing value for --manifest/`, no stack trace.
- `qw warpspace sync demo.lock.json --root -q` -> exit `3`, `stderr` matches `/Missing value for --root/`, no stack trace.
- `qw warpspace lock demo.toml --root <tmp>` -> exit `3`, `stderr` matches `/Unknown option: --root/`, no stack trace.
- `qw install positional-warpspace.toml --manifest flag-warpspace.toml` -> exit `3`, `stderr` matches `/Use either positional manifest path or --manifest/`, no stack trace.
- `qw install -q` (missing `warpspace.toml`) -> exit `1`, `-q` is not treated as positional.
- `qw warpspace locate <path> --lock <lockPath> --root <root> --cwd <cwd> [--basis <ref>] --json` -> exit `0` on valid path; exit `1` with `warpspace.ewarp_locate_*` or `warpspace.locate_failed` or `warpspace.ewarp_lock_invalid` on errors.
- `qw warpspace locate <path> --lock <lockPath> --root <root> --cwd <cwd>` (no `--json`) -> exit `0`, Parley-vous JSONL (`run`, `result`, `end`).
- `qw --human warpspace locate <path> --lock <lockPath> --root <root> --cwd <cwd>` -> exit `0`, human prose on `stdout`.
