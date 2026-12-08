---
title: qw cli/v1 result-schema representability assessment
status: proposed
---

# `qw` `cli/v1` result-schema representability assessment

This assessment evaluates all seven `qw.*.result` Draft 2020-12 schemas in
[apps/warp/src/schemas.mjs](../../../../apps/warp/src/schemas.mjs) against
[Wesley RFC 0001 §6.1](https://github.com/flyingrobots/wesley/blob/main/docs/rfc/0001-wesley-cli.md#61-json-schema-semantics)
and the `wesley.cli.canon/v1` type graph (`TypeRef`, `ObjectDef`, `EnumDef`,
`ResultSpec`).

- **Governing decision**:
  [DECISION_qw-cli-canon-v1.md](./DECISION_qw-cli-canon-v1.md) Ruling 10 (D10)
  requires lossless result-schema representability and forbids loosening `#94`
  validation or forcing a lossy SDL encoding.
- **Evidence status**: Static field-by-field comparison against
  `apps/warp/src/schemas.mjs` and Wesley RFC 0001 §6.1. No `qw` `@cliResult`
  SDL has been authored; existing `#94` schemas remain authoritative on the
  production path.
- **Aperture**: Covers only the 7 existing `qw.*.result` (`1.0.0`) schemas in
  `apps/warp/src/schemas.mjs`; planned future `qw` commands are out of scope.

## Summary of findings

1. **Zero of the 7 `qw.*.result` schemas are 100% losslessly representable in
   `cli/v1` §6.1 as currently specified.** Every schema uses at least
   `kind: { const: "..." }` literal tags and `NON_EMPTY_STRING`
   (`minLength: 1`) refinements, neither of which is admitted by `cli/v1` §6.1.
2. **Two schemas (`qw.warpspace.sync.result` and `qw.warpspace.locate.result`)
   are structurally representable** in `cli/v1` §6.1 except for `const`
   literals and `minLength: 1` string refinements.
3. **Five schemas (`qw.init.result`, `qw.install.result`,
   `qw.warpspace.lock.result`, `qw.warpspace.verify.result`, and
   `qw.warpspace.doctor.result`) use deeper non-`cli/v1` constructs**:
   - Open/untyped dynamic maps (`additionalProperties: true`).
   - Typed dynamic maps (`additionalProperties: { type: "string" }`).
   - Discriminated `anyOf` object sum types (`RUNTIME_PROJECTION_PAYLOAD`).
   - Heterogeneous `anyOf` scalar/array unions (`issues[].evidence`).
   - Optional (omissible) properties vs required-nullable properties.
   - Hyphenated enum values (rejected by `wesley-cli-canon`'s
     GraphQL identifier rule `[_A-Za-z][_0-9A-Za-z]*` on `EnumValueDef.name`).
   - `minItems: 1` on result arrays (`LOCK_PAYLOAD.repos`).
   - Integer domain bounds (`minimum: 0` / `minimum: 1`) and unbounded integer
     maxima vs `cli/v1` signed 32-bit `Int`.
4. **Envelope fields are not payload gaps.** `resultEnvelopeSchema` adds
   `event`, `t`, `seq`, `run`, and `_schema` (`id`, `version`). Per RFC 0001
   §6.1, `@cliResult` models only the application payload; protocol envelope
   fields belong to the Parley-vous adapter.

## `cli/v1` §6.1 baseline

Per Wesley RFC 0001 §6.1 and `wesley.cli.canon/v1`:

- **Admitted types**: `String`, `Boolean`, `Int` (32-bit signed), `EnumDef`
  (values must be valid GraphQL names matching `[_A-Za-z][_0-9A-Za-z]*`),
  closed acyclic `ObjectDef` (`additionalProperties: false`, non-empty fields,
  no field arguments), and `List` (empty lists permitted; nullable elements and
  nullable lists supported).
- **Presence model**: All declared output object fields are required in JSON
  Schema; GraphQL nullability (`T` vs `T!`) models `value | null` when the key
  is present, not key omission.
- **Excluded in v1**: `Float`, `ID`, custom scalars, `union` / `interface`,
  recursive object cycles, open/dynamic maps, `const` literals, `minLength`,
  `minItems`, integer `minimum`/`maximum` bounds, and 53-bit/unbounded integers.

## Envelope vs payload boundary

`resultEnvelopeSchema(id, { required, properties })` in
`apps/warp/src/schemas.mjs` wraps every `qw.*.result` payload with five
protocol envelope fields:

| Envelope field | Schema in `schemas.mjs` | `cli/v1` §6.1 status |
| --- | --- | --- |
| `event` | `{ const: 'result' }` | Protocol envelope (outside `@cliResult`) |
| `t` | `{ type: 'integer', minimum: 0, maximum: 9007199254740991 }` | Protocol envelope (outside `@cliResult`) |
| `seq` | `{ type: 'integer', minimum: 1, maximum: 9007199254740991 }` | Protocol envelope (outside `@cliResult`) |
| `run` | `NON_EMPTY_STRING` | Protocol envelope (outside `@cliResult`) |
| `_schema` | `{ id: { const: id }, version: { const: '1.0.0' } }` | Protocol metadata (`ResultSpec.(id, version)`) |

Note that `kind` (and `ok` where present) are inside `properties` passed to
`resultEnvelopeSchema`, so they are part of each application payload contract.

## Per-schema representability matrix

### Summary across all 7 schemas

| Result ID | Representable constructs | Unsupported constructs (`outside cli/v1 §6.1`) | Lossless in `cli/v1`? |
| --- | --- | --- | --- |
| `qw.init.result` | Closed objects, `Boolean`, `[String!]!`, nullable `Object` (`node`), nullable `String` (`package`, `version`) | `const` (`kind`, `node.runtime`), `minLength: 1`, optional-vs-null fields, hyphenated enums (`source`, `runner`, `commandSet`, `generated`), typed dynamic map (`generatedCommands[].env`) | **No** |
| `qw.install.result` | Closed objects, `Boolean`, nullable `Object` (`sync`) | `const` (`kind`, `runtime.status`, `runtime.runtimeKind`, `sync.kind`, `verification.kind`), `minLength: 1`, `minimum: 0` / unbounded `Int` (`locked.repoCount`), `anyOf` sum type (`runtime`), plus all `VERIFY_PAYLOAD` gaps | **No** |
| `qw.warpspace.lock.result` | Closed objects, `[Object!]!` | `const` (`kind`, `lock.kind`), `minLength: 1`, `minimum: 0` / `minimum: 1` / unbounded `Int` (`repoCount`, `lock.version`, `lock.warpspace.version`), `minItems: 1` (`lock.repos`), open maps (`crates`, `packages`, `runtime`, `contracts`) | **No** |
| `qw.warpspace.verify.result` | Closed objects, `Boolean`, `[Object!]!` | `const` (`kind`), `minLength: 1`, optional-vs-null (`repos[].head/origin`, `issues[].expected/actual/status/evidence`), hyphenated enum (`issues[].code`), heterogeneous `anyOf` (`issues[].evidence`), unbounded `Int` (`issues[].status`) | **No** |
| `qw.warpspace.sync.result` | Closed objects, `Boolean`, `[Object!]!` | `const` (`kind`), `minLength: 1` (5 string fields) | **No** (refinements/literals only) |
| `qw.warpspace.doctor.result` | Closed objects, `Boolean` | `const` (`kind`, `verification.kind`), plus all `VERIFY_PAYLOAD` gaps | **No** |
| `qw.warpspace.locate.result` | Closed objects, `String!` (`repoRelativePath`), `String` (`basisLocator`, `typedLocator.basis`), `[String!]!` (`typedLocator.segments`) | `const` (`kind`, `typedLocator.kind`, `runtimeProjection.hashScope`), `minLength: 1` (8 string fields) | **No** (refinements/literals only) |

### Detailed construct breakdown

#### 1. `qw.init.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `template`, `toolchain`, `materializedFamilies[]`,
    `generatedCommands[]` closed objects.
  - `toolchain.node`: `anyOf: [{ type: 'null' }, { type: 'object', ... }]`
    maps directly to a nullable object field (`node: NodeToolchain`).
  - `toolchain.wesley.package` and `toolchain.wesley.version`: required
    `NULLABLE_STRING` maps directly to `String`.
  - `generatedCommands[].args`: `{ type: 'array', items: { type: 'string' } }`
    maps directly to `[String!]!`.
- **Outside `cli/v1` §6.1**:
  - `kind: { const: 'warp.init.result.v1' }` and
    `toolchain.node.runtime: { const: 'node' }`.
  - `NON_EMPTY_STRING` (`minLength: 1`) on 29 required/optional string fields.
  - Optional-but-present-non-null fields: `node.sourceSite`,
    `node.installRoot`, `wesley.versionSource`, `wesley.sourceSite`,
    `wesley.installRoot`.
  - Optional-and-nullable fields: `node.package`, `node.variant`,
    `wesley.requestedVersion`.
  - Hyphenated enum values:
    - `node.source`: `'package-source'`
    - `wesley.source`: `'local-sibling-entrypoint'`, `'local-sibling-binary'`,
      `'package-source'`
    - `wesley.runner`: `'node-entrypoint'`, `'native-binary'`
    - `wesley.commandSet`: `'legacy-node'`, `'native-rust'`
    - `generated`: `'skipped-by-flag'`
  - Typed dynamic map: `generatedCommands[].env`
    (`{ type: 'object', additionalProperties: { type: 'string' } }`, also
    optional).

#### 2. `qw.install.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `ok: Boolean!`; `locked` closed object;
    `sync: { anyOf: [{ type: 'null' }, SYNC_PAYLOAD] }` wrapper as nullable
    `SyncPayload`.
- **Outside `cli/v1` §6.1**:
  - `kind: { const: 'warp.install.result.v1' }`.
  - `NON_EMPTY_STRING` (`minLength: 1`) on `manifestPath`, `lockPath`, `root`.
  - `locked.repoCount`: `{ type: 'integer', minimum: 0 }` (non-negative bound,
    no 32-bit upper bound).
  - `runtime` (`RUNTIME_PROJECTION_PAYLOAD`): `anyOf` discriminated sum type
    (`status: 'skipped'` with `reason` vs `status: 'written'` with `profile`,
    `runtimeKind: { const: 'devcontainer' }`, `path`, `mount`, `image`).
  - `sync` (`SYNC_PAYLOAD`) and `verification` (`VERIFY_PAYLOAD`): inherit all
    gaps of `SYNC_RESULT_SPEC` and `VERIFY_RESULT_SPEC`.

#### 3. `qw.warpspace.lock.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `lock`, `lock.manifest`, `lock.warpspace`, and
    `lock.repos[]` closed objects.
- **Outside `cli/v1` §6.1**:
  - `kind: { const: 'warp.warpspace.lock.result.v1' }` and
    `lock.kind: { const: 'warpspace.constellation-lock.v1' }`.
  - `NON_EMPTY_STRING` (`minLength: 1`) on 12 string fields.
  - Integer bounds / unbounded integers: `repoCount` (`minimum: 0`),
    `lock.version` (`minimum: 1`), `lock.warpspace.version` (`minimum: 1`).
  - Array refinement: `lock.repos` has `minItems: 1`.
  - Open/untyped dynamic maps: `lock.crates`, `lock.packages`, `lock.runtime`,
    `lock.contracts` (`{ type: 'object', additionalProperties: true }`).

#### 4. `qw.warpspace.verify.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `ok: Boolean!`; `repos[]` and `issues[]` closed
    objects; `repos[].ok: Boolean!`.
- **Outside `cli/v1` §6.1**:
  - `kind: { const: 'warp.warpspace.verify.result.v1' }`.
  - `NON_EMPTY_STRING` (`minLength: 1`) on `lockPath`, `root`, `repos[].name`,
    `repos[].path`, `repos[].expected`, `repos[].head`, `repos[].origin`,
    `issues[].repo`, `issues[].path`.
  - Optional-vs-null fields: `repos[].head`, `repos[].origin`,
    `issues[].expected`, `issues[].actual`, `issues[].status`,
    `issues[].evidence`.
  - Hyphenated enum values on `issues[].code`: `'missing-checkout'`,
    `'head-unreadable'`, `'head-mismatch'`, `'origin-unreadable'`,
    `'origin-mismatch'`, `'status-unreadable'`, `'dirty-worktree'`.
  - Heterogeneous `anyOf`: `issues[].evidence` is
    `anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }]`.
  - Integer domain: `issues[].status` is `{ type: ['integer', 'null'] }`
    without 32-bit bounds (process exit status).

#### 5. `qw.warpspace.sync.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `repos[]` closed object; `repos[].cloned: Boolean!`.
- **Outside `cli/v1` §6.1**:
  - `kind: { const: 'warp.warpspace.sync.result.v1' }`.
  - `NON_EMPTY_STRING` (`minLength: 1`) on `lockPath`, `root`, `repos[].name`,
    `repos[].path`, `repos[].resolved`.

#### 6. `qw.warpspace.doctor.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `ok: Boolean!`.
- **Outside `cli/v1` §6.1**:
  - `kind: { const: 'warp.warpspace.doctor.result.v1' }`.
  - `verification` (`VERIFY_PAYLOAD`): inherits all gaps of
    `qw.warpspace.verify.result`.

#### 7. `qw.warpspace.locate.result` (`1.0.0`)

- **Representable**:
  - Top-level closed object; `repoRelativePath: String!`;
    `basisLocator: String`; `typedLocator` and `runtimeProjection` closed
    objects; `typedLocator.basis: String`; `typedLocator.segments: [String!]!`.
- **Outside `cli/v1` §6.1**:
  - `const` literals: `kind: { const: 'warp.warpspace.locate.result.v1' }`,
    `typedLocator.kind: { const: 'warp.locator.v1' }`,
    `runtimeProjection.hashScope: { const: 'excluded' }`.
  - `NON_EMPTY_STRING` (`minLength: 1`) on `lockPath`, `input`, `repo`,
    `locator`, `typedLocator.warpspace`, `runtimeProjection.path`,
    `runtimeProjection.root`, `runtimeProjection.cwd`.

## Gap routing: upstream capability vs payload redesign

Per D10, Continuum prefers preserving `#94` wire contracts and requesting
justified upstream capabilities over unnecessary wire redesigns, while
documenting the explicit `v2` payload redesign option for each gap.

| Gap category | Affected schemas | Primary route (recommended) | Alternative route (`v2` payload redesign) |
| --- | --- | --- | --- |
| `const` string literals (`kind`, `runtime`, `status`, `runtimeKind`, `hashScope`) | All 7 schemas | **Upstream capability (`cli/v2` / directive)**: add a literal/const directive on scalar fields (or discriminator tag on union arms). | Drop redundant `kind`/`hashScope` constants or replace with single-member enums in a `v2` payload. |
| `minLength: 1` (`NON_EMPTY_STRING`) | All 7 schemas | **Upstream capability (`cli/v2` / refinement directive)**: support string refinement constraints (e.g. `@minLength(1)`) in Canon result fields and JSON Schema / Zod emitters. | Relax to plain `String!` (`{ type: 'string' }`) in `v2` only if handler invariants guarantee non-emptiness elsewhere (weakens `#94` contract). |
| Hyphenated enum values (`code`, `source`, `runner`, `commandSet`, `generated`) | `init`, `install`, `verify`, `doctor` | **Upstream capability (`cli/v2` / wire-value directive)**: allow GraphQL enum values to declare their JSON wire string (e.g. `@enumValue(value: "package-source")`). | Rename enum wire strings to `UPPER_SNAKE_CASE` / `snake_case` in a breaking `v2` payload contract. |
| Optional (omissible) vs required-nullable fields | `init`, `install`, `verify`, `doctor` | **Upstream capability (`cli/v2` / presence model)**: distinguish optional field presence from nullable value in output objects (or keep `#94` host validators). | Emit explicit `null` for all absent fields in a `v2` payload so every declared key is always present. |
| `anyOf` discriminated object union (`RUNTIME_PROJECTION_PAYLOAD`) | `install` | **Upstream capability (`cli/v2` / GraphQL `union`)**: admit GraphQL `union` types in `cli/v2` result graphs mapped to JSON Schema `oneOf`/`anyOf`. | Split into two nullable fields (`skipped`, `written`) or flatten with nullable fields in `v2` (lossy without cross-field constraints). |
| Heterogeneous `anyOf` (`evidence`: `string \| string[]`) | `install`, `verify`, `doctor` | **Payload redesign (`v2`) or upstream union**: simplest `v2` cleanup is normalizing `evidence` to `[String!]` (`string[] \| null`); otherwise requires `cli/v2` union/box support. | Normalize `issues[].evidence` to always be `string[]` (empty or 1-element array) in a `v2` verify payload. |
| Open/untyped maps (`crates`, `packages`, `runtime`, `contracts`) and typed maps (`env`) | `init`, `lock` | **Upstream capability (`cli/v2` / `Json` / `Map` scalar)** or **host-owned schema boundary**: lockfile sections are intentionally extensible and `env` is an arbitrary key-value map. | Replace `env` with `[{ key: String!, value: String! }]` in `v2`; `lock` open sections cannot be closed without losing constellation extensibility. |
| `minItems: 1` (`LOCK_PAYLOAD.repos`) | `lock` | **Upstream capability (`cli/v2` / refinement directive)**: allow `@minItems(1)` on result list fields. | Relax to `[LockRepo!]!` in `v2` (loses non-empty repos check at schema layer). |
| Integer `minimum` bounds and 32-bit `Int` limit | `install`, `lock`, `verify`, `doctor` | **Upstream capability (`cli/v2` / integer bounds or `Int64` / `NonNegativeInt`)** for `minimum: 0`/`1`; `repoCount`, `version`, and `status` fit 32-bit signed range in practice if bounded explicitly. | Document 32-bit `Int` range in `v2` if `minimum` constraint is dropped or enforced in handler. |

## Migration recommendation

1. **Keep `#94` Draft 2020-12 schemas authoritative in `apps/warp/src/schemas.mjs`.**
   Do not loosen `NON_EMPTY_STRING`, drop `const` tags, or rewrite `anyOf` /
   open maps just to fit `cli/v1` §6.1.
2. **Proceed with `#97` (argument SDL) and `#99` (parser integration) without
   blocking on `@cliResult` migration.** Per D10, `qw` can adopt the
   generated `cli/v1` argument parser while retaining `#94` result schemas and
   validation at the host boundary, provided the adapter does not falsely
   advertise generated `@cliResult` schemas for unsupported shapes.
3. **Treat `qw.warpspace.sync.result` and `qw.warpspace.locate.result` as the
   earliest `@cliResult` pilot candidates** once `cli/v2` (or a `cli/v1` profile
   extension) supports `const` string literals and `minLength: 1` refinements.
4. **Gate full 7-command `@cliResult` migration** on a scoped upstream
   `wesley-cli` capability decision covering: (a) refinements (`minLength`,
   `minItems`, integer `minimum`), (b) `const` literals and wire-string enum
   values, (c) optional-vs-null field presence, (d) GraphQL `union` / `anyOf`
   objects, and (e) dynamic/open maps (or an explicit `v2` redesign for
   `evidence` and `env`).
