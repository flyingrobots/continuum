---
title: Cross-runtime protocol fixtures
status: current
audiences: [maintainer, agent, stack-maintainer]
intents: [check-evidence, conform-to-family]
---

# Cross-runtime protocol fixtures

Echo and `git-warp` maintainers can compare the same delivery decisions without
sharing a runtime. For example, a retry can return the original acceptance on
`main` while adding **zero** effects. Matching only the word “accepted” would
miss a second write.

Continuum supplies [the inputs](../../conformance/v1/input.json),
[the answer key](../../conformance/v1/expected.json) and
[a report checker](../../conformance/v1/check.mjs). Each runtime owns its
adapter. The fixtures exercise the [observer occurrence law](../explanation/observer-api-contract.md#intents-occurrences-and-admission).
They establish no runtime or interoperability claim in the
[contract registry](../contract-family-registry.md#runtime-boundary-noun-matrix).

## Runner contract

Pin all files to one Continuum revision. A runner reads one UTF-8 JSON input
from standard input and emits one UTF-8 JSON report on standard output. It
takes no answer key. Send diagnostics to standard error. Exit zero for a
complete observation, even when a decision disagrees with the oracle. Exit
nonzero if setup fails, a scenario is unsupported, evidence is unavailable,
or the input version is unknown. A skipped case cannot pass.

Run each adapter independently. With Node.js 22 or 24, check its exit status
before comparing its output. This illustrative command assumes the runtime
provides an executable named `fixture-runner` on your path.

```sh
fixture-runner < conformance/v1/input.json > report.json &&
  node conformance/v1/check.mjs < report.json
```

The checker exits silently with code 0 for a match. Code 1 means a mismatch,
including an incomplete report or wrong version. Code 2 means the checker
could not read UTF-8 JSON. Keep the input revision, adapter revision, runtime
revision and trace with the result. Indicate which evidence the runtime
produced natively and which the adapter translated. The checker compares
reported observations. It cannot establish how a runner obtained them.

## Version 1 input

The exact `version` string is `continuum.protocol-fixtures/1`. It identifies
the structure and semantics. Keep the version when adding a scenario with
the same fields and meaning. Change the version and directory for
incompatible changes. Match scenarios to the pinned revision, including
order. Use unique object keys throughout.

| Field | Meaning |
| --- | --- |
| `intent` | Shared applied-intent declaration without `args` or a digest. The comment operation is synthetic. |
| `claims` | Map from a step name to the occurrence's `issuer` and `localId`, plus the intent's `args`. |
| `scenarios` | Ordered cases. Each starts in a fresh environment. Retain all state across its ordered `steps`. |

Each scenario has a unique `id`. Its claim `family` is `occurred-intent`.
Resolve every step name in `claims` and add its `args` to the shared
declaration. For `action: identify`, compute identity without admission.
For `action: deliver`, send each act as live ingress through the runtime's
admission boundary. Use a test operation with one observable effect per
fresh acceptance. Preserve the occurrence, the applied bytes and their
binding when translating the operation.

- `sourceBasis` and `receivingBasis` each name a `worldline` and a `frontier`.
  Both start at the same `root` on `main`. These names are local fixture
  handles. Advance the receiver naturally between steps. A retry carries
  the original authored act.
- `target` is the requested destination. Bind the receiver only to
  `receivingBasis.worldline`. Set up `other` as a distinct worldline. A
  request for `other` cannot silently execute on either worldline.
- `authority.policy` is `author-only` for this protected strand. Authenticate
  `sender` separately from the occurrence issuer. Only `author` may write
  in these cases, since `delegated` is false. The unauthorized sender
  has no other grant.

## Report and required evidence

The report contains exactly `version` and `scenarios`. Each scenario contains
its `id` and a `steps` array with one observation per input step. Each
corresponding step in the answer key holds a nonempty array of **alternative**
observations. Match one whole alternative by structural JSON equality.
Object key order is immaterial. Array order, types and field sets matter.

For identity, return `occurrenceKeyDigest`, `appliedDigest` and
`occurredDigest` as lowercase `sha256:` values. The vectors use only ASCII
strings and objects. Hash compact UTF-8 JSON with recursively sorted keys
and no trailing newline, following [Continuum core](../../packages/core/src/index.mjs).
Hash the following objects respectively.

1. The pair of fields `issuer` and `localId`.
2. The complete declaration with `args`, before attaching any digest.
3. The pair of fields `occurrenceKeyDigest` and `appliedDigest`.

For delivery, derive these fields from observed decisions and state changes.

| Field | Required evidence |
| --- | --- |
| `outcome` | The decided result, normalized to `accepted`, `conflict` or `obstruction`. |
| `decisionStep` | On acceptance only, the one-based first step with this decision identity. Confirm reuse from the retained decision, independently of input equality. |
| `reason` | On refusal only, the typed cause. A timeout or generic failure cannot stand in for one. |
| `effects` | One worldline name per new application of the act during this step. Count repeated effects even if the final value is unchanged. |
| `attributed` | Worldlines credited with staging or admitting this act by the reported decision. Preserve the original attribution on retry. Inspect both worldlines even on refusal. |

The `duplicate` case has the following two observed steps, shown without
the report envelope.

```json
[
  { "outcome": "accepted", "decisionStep": 1, "effects": ["main"], "attributed": ["main"] },
  { "outcome": "accepted", "decisionStep": 1, "effects": [], "attributed": ["main"] }
]
```

The `rebound` case changes the applied bytes under the same occurrence key.
It accepts either a conflict or a typed obstruction for that step. The last
delivery must still recover the first decision. The `wrong-worldline` and
`unauthorized` cases require typed obstruction with no effect or attribution.
No case compares log bytes, private identifiers or storage layouts.
