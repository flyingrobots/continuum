---
title: Comparable-basis transport before import
status: current
audiences: [maintainer, agent, stack-maintainer]
intents: [check-an-invariant, conform-to-family]
---

# Comparable-basis transport before import

A receiver needs to know what a remote claim means at its own frontier
before it can judge the claim. Suppose a source at `s1` and a receiver at
`r2` descend from the same commit. The receiver can compare their claims
if it can verify both paths and account for the changes between them.
If it cannot find its anchor, it must obstruct the import. Receiving the
same bundle twice cannot supply that missing proof.

## Inputs and authority

`Transport(F_rep, Σ, F_recv)` re-expresses a family of remote claims at a
specified receiving frontier. The following requirements bind both sides
of the [runtime-boundary family](../../schemas/continuum-runtime-boundary-family.graphql).

- `F_rep` identifies the source runtime and authored basis. Check the
  bundle's `baseFrontier` against the source worldline, the witnessed suffix
  and the provenance of its entries.
- `Σ` is the claimed family carried by `CausalSuffixBundle.sourceSuffix`.
  Verify the shell, referenced claims, dependencies and their bindings.
  A bundle digest identifies delivered material. It supplies no comparison
  proof by itself.
- `F_recv` identifies the receiving runtime and the bundle's
  `targetFrontier`. The receiver checks this exact basis against its own
  history and the requested destination. Compare complete provenance
  references, including the worldline, tick and commit hash. Never infer
  the destination from the sender or silently substitute the latest head.

Before reading restricted material, check the sender's authority, the
receiver's right to inspect each witness and the permitted target. Bound
the claim count, evidence bytes and comparison work, including ancestry
search and translation. Stop before exceeding a limit. A sender's right
to transmit evidence grants no right to commit it.

## Comparison and normalization

The receiver must establish one of these relations.

- **Shared ancestry.** Verify both anchors identify the same commit under
  the same identity rules. Verify the path from each anchor to its named
  frontier. Equal ticks, labels or observed values alone prove nothing.
- **Witnessed correspondence.** Verify an explicit translation between
  the anchors under a named, versioned rule. Retain its scope, direction,
  coordinate mapping and evidence that it preserves each required causal
  dependency. Reject ambiguous or incomplete mappings.

For either relation, account for both paths to the frontiers. Map every
claim and dependency into the receiving context. Preserve the authored
identity, bytes, order constraints and provenance. Record the original
and normalized references together. If two distinct claims would collapse,
a dependency would disappear or the relation cannot justify a mapping,
obstruct the whole family. Never manufacture ancestry to fill a gap.

## Evidence and refusal

The read-only `transportEvidence` query returns `TransportEvidence` for
a bundle digest. Each result names both runtimes. Its local `evidenceId`
identifies the record and has no role in deduplication. Its `witnessDigest`
identifies retained, inspectable evidence bound to the bundle, both
frontiers, the comparison attempted and the result. Apply disclosure
limits to that evidence and distinguish translated from native evidence.

A `TransportedFamily` identifies both anchors, the comparison kind and
the normalized family. Its witness must support replay of the mapping,
including the rule version, checked paths or correspondence and the
per-claim bindings. Verify the normalized family against
`normalizedFamilyDigest` before handing it to admission.

A `TransportObstruction` records the available anchors and a typed cause.
Its witness identifies the failed check and the missing reference,
contradiction, exhausted limit or denied scope. Omit unavailable or
restricted anchors. Keep enough non-sensitive evidence to explain the
refusal. An obstruction introduces no family, admission, attribution or
effect. Never fall back to direct import.

| Cause | Required response |
| --- | --- |
| `MISSING_BASIS` | Identify the missing anchor, path, claim or comparison evidence. |
| `INCOMPATIBLE_BASIS` | Identify the contradictory reference, relation or mapping. |
| `RESOURCE_LIMIT` | Identify the bound that prevented a complete comparison. |
| `MISSING_AUTHORITY` | Identify the denied operation without revealing protected material. |

## Identity and admission

Bind `transportDigest` to the canonical tuple of source runtime, authored
frontier, original family identity, target runtime, receiving frontier,
comparison rule and version, and normalized family digest. Use the same
declared canonical encoding and digest profile for all participants.
Exclude delivery attempts, envelopes, local handles and incidental proof
paths. Keep the tuple and check its binding on reuse. An identifier with
conflicting contents cannot count as a retry.

Reintroducing the same transported family at the same basis reuses its
transport identity. It introduces no second family. Preserve each original
occurrence across retransmission and changes in packaging. A changed
frontier requires a fresh comparison. It grants no new occurrence.

**Transport introduces no second admission law.** Only the receiver's
ordinary admission process can judge the normalized claims. Recheck
authority and basis there. A successful comparison can still lead to
refusal. An already decided retry reuses the retained decision and cannot
create a second effect. Link any resulting `ImportOutcome` to the same
bundle and target runtime, with both its target basis and its admission
response bound to the exact receiving frontier.

## Evidence boundary

The [transport fixtures](../reference/protocol-fixtures.md#version-2-transport)
check reports for a shared anchor, missing or incompatible evidence,
bounded refusal and duplicate delivery. They provide no proof of a sibling
runtime, a particular translation or cross-runtime compatibility. See the
[contract registry](../contract-family-registry.md#runtime-boundary-noun-matrix)
for the publication boundary.
