---
title: Adopt Wesley CLI Canon v1 for qw
status: accepted
issue: flyingrobots/continuum#96
ratified_by: James Ross
ratified_at: 2026-12-07
---

# Decision: Adopt Wesley CLI Canon v1 for `qw`

Status: accepted — ratified by James Ross on 2026-12-07. This note approves the migration policy; it does not claim implementation, conformance, release, or settlement.

## Context and evidence

The parity inventory in #95 identifies ten deltas. Its result-schema baseline predates #94's explicit schemas and is updated alongside this decision. Review sources:

- [Continuum #96](https://github.com/flyingrobots/continuum/issues/96), [#95](https://github.com/flyingrobots/continuum/issues/95), [#94](https://github.com/flyingrobots/continuum/issues/94), [#97](https://github.com/flyingrobots/continuum/issues/97), [#99](https://github.com/flyingrobots/continuum/issues/99).
- [Wesley RFC 0001](https://github.com/flyingrobots/wesley/blob/main/docs/rfc/0001-wesley-cli.md), reviewed blob `2ac412834e89c082a691587f468cee3fa685f5`, especially §§3–4, 6.1, 7.2, 8.4–8.5.
- [qw CLI source](https://github.com/flyingrobots/continuum/blob/main/apps/warp/src/cli.mjs), reviewed blob `72534d32bcfd48ad94e338856dfc8b67f19306eb`.
- [qw result schemas](https://github.com/flyingrobots/continuum/blob/main/apps/warp/src/schemas.mjs), reviewed blob `790055ca969f4e04de1e9d8fb1319d79b4fee25e`.
- [Parley-vous writer](https://github.com/flyingrobots/parley-vous/blob/e0551efabdda6f4f568d5699cea506fce3f70242/packages/parley-vous/src/write/tool.ts) and [public exports](https://github.com/flyingrobots/parley-vous/blob/e0551efabdda6f4f568d5699cea506fce3f70242/packages/parley-vous/src/write/index.ts), inspected revision `e0551efabdda6f4f568d5699cea506fce3f70242`; this is an inspected upstream revision, not a verified installed or released dependency.

## Rulings

1. **Remove `--json`.** JSONL remains the default machine output. Remove the redundant flag from all seven command definitions, usage and call sites. No silent stripping, compatibility parser, or warnings on stdout. Treat refusal of the retired flag as an intentional breaking change.
2. **Adopt duplicate refusal.** All repeated scalar options and switches are refused using `cli.duplicate_option`, including alias collisions where aliases remain declared. No last-wins behavior.
3. **Adopt equals forms.** Value-taking long flags accept both `--name value` and `--name=value`. Declared Boolean switches reject all explicit values, including empty, true and false. Preserve exact strings, including empty values; reject unsuitable filesystem/domain values separately, before effects.
4. **Adopt standalone help.** Root, recognized branch and leaf help target the exact node. Mixed controls follow the exact RFC grammar and diagnostic precedence (including unresolved branch behavior). No application handler runs on help.
5. **Adopt root-only version.** The declared tool version is authoritative; version control runs no handler. Do not retain an independent version literal in the host wrapper.
6. **Adopt delimiter semantics.** Preserve the first `--` for the Canon; after it, all tokens are literal positionals, including a second `--` or control-looking strings. No outer protocol layer may consume or reinterpret the delimiter.
7. **Adopt dash-token rules and remove ineffective quiet flags.** A lone `-` is a valid string token, dash-prefixed long-option string values use equals form, and unknown options are rejected according to the Canon. Remove `--quiet` and `-q` from `init` and `install`: they are no-ops where parsed, and `init -q` is unreachable as an option. Do not invent quiet semantics in this migration. The RFC's illustrative contract does not require production `qw` to retain these flags.
8. **Separate protocol controls.** `--parley-vous` is a generator mode, not a runtime CLI namespace defined in RFC 0001. Preserve `--human` and its legacy alias `--humanize` as explicitly documented host-prefix controls, at most one spelling per invocation; retain `qw --schema` as a standalone protocol discovery action. Do not scan through command arguments for protocol flags. Prefix controls are removed only at the documented boundary before canonical parsing; preserve all remaining tokens exactly. Canon help/version are standalone and do not invoke handlers; protocol control combinations not explicitly supported are refused. Refuse `--dry-run` without entering a mutating handler until a separately verified effect-safe implementation exists. Do not assume a writer dry-run bit prevents application writes. Exact integration and protocol discovery behavior require a pinned G4 witness. If the current public writer API cannot accept pre-resolved actions without reparsing, block integration and request the narrow public API upstream; do not use internal functions or synthetic argv to fake parity.
9. **Preserve exit policy; adopt structured errors.** Successful controls and successful application completion exit 0. Preserve existing domain failure exit 1, protocol startup refusal exit 3, and protocol-specific operational failures as specified by the pinned writer. Every Canon failure is a structured `cli.*` diagnostic with exact fields and indices relative to Canon argv. Translate to the appropriate protocol startup failure (normally `startup.arguments_invalid`, retaining more specific protocol codes where required); specify and test the mapping. Preserve structured diagnostic data through a protocol-supported, versioned mechanism; no arbitrary fields in a closed envelope and no raw argv leakage or fabricated successful runs. If lossless mapping is unsupported, gate integration on upstream capability. Application errors retain their existing meaning and codes. Document new `resolved` representation and canonical leaf IDs; do not claim old and new invocation digests are interchangeable.
10. **Require lossless typed results; defer unsupported shapes.** Keep #94's exact current result identities, schemas, payloads and validation on the existing production path. Migrate only shapes for which an exact schema/payload and protocol-association witness exists. Current schemas include dynamic maps, sum types, absent properties, literals, refinements and numeric domains not admitted by `cli/v1` §6.1. Do not loosen those schemas or force a lossy SDL encoding, nor attach placeholder schemas or falsely declare emitted-result associations. Split argument SDL authoring from complete result migration; file a narrowly scoped representability task and route each unsupported feature either to an independently approved semantic-profile extension or to an explicitly versioned application payload redesign. Prefer preservation and a justified upstream capability to an unnecessary wire redesign. Do not change the `cli/v1` grammar or claim full generated Parley-vous integration before the applicable witness passes. A parser-only pilot may retain the existing independently validated result contracts at the host boundary if protocol integration is faithful and its limited scope is explicit; it is not complete result migration or full G4 adoption.

## Preserved command semantics

- All seven leaf commands and their meaningful flags/positionals remain; planned commands remain outside scope.
- `warpspace.sync` retains required `root: String! @flag(name: "--root")`; omission is `cli.missing_required` when it is the first missing required field. Never infer a sync target from cwd or the lock directory.
- `install` retains two optional mutually exclusive manifest sources and the application fallback `warpspace.toml`. The parser represents absence; filesystem/cwd/manifest-derived defaults are applied by the handler, not the Canon.
- Keep existing meaningful Boolean defaults, verification failures and application effects. Review `idempotent` and `network` assertions for each leaf independently. Protocol read/write metadata must be separately authorized by a supported upstream contract; do not infer it or reuse a branch-wide result union.
- Preserve every #94 result constraint until an explicitly approved versioned replacement exists. Protocol envelope fields are not application result fields.

## Integration obligations

- Correct #95's inventory against #94 and add coverage for empty strings, invalid tokens, diagnostic precedence, removed quiet flags, protocol flags and effects, canonical normalized receipt representation, and result-schema representability. Record pinned old/new inputs and evidence.
- Split #97 into argument SDL and result contract representability/migration; replace its unsupported unconditional exact-result requirement with an evidence-backed dependency. Allow argument authoring once #96 and G0 settle. Require a separate, named result capability/release dependency for full adoption.
- Amend #99 so the generated parser is the sole command grammar, with no legacy parser fallback. Require a pinned public writer integration that accepts resolved leaf actions without consuming canonical controls or delimiters and advertises only authorized result schemas. Do not claim full integration for a base-only pilot. Keep existing production output validation until exact generated replacements exist.
- Test all seven commands, controls, refused invocations, exact diagnostics and indices, nonexecution on parser errors and controls, and protocol records. Verify dry-run cannot mutate application state before enabling it. Audit repository and downstream callers for retired flags and protocol prefix changes; publish a migration guide. Recommend the next breaking pre-1.0 release be `0.2.0` (or the next appropriate version at release), not a patch release. Result contract versions are independent of the CLI tool version.
- Apply RFC 0001 G5/G6 and Tier 1/Tier 2 gates; require named release artifacts where the dependency crosses repositories. No conformance or implementation witness is claimed by this decision.

## Settlement

Ratified decision committed and linked from #96 and `CHANGELOG.md`; follow-up Taskalisk dependencies recorded before closing #96. The decision is not a runtime migration; the existing CLI stays unchanged until its integration gates pass.
