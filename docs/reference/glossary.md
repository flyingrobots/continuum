---
title: Shared Noun Glossary
status: current
audiences: [newcomer, maintainer, agent]
intents: [look-up-a-term]
---

# Shared Noun Glossary

The canonical vocabulary for shared Continuum nouns. One canonical term per
concept; define unfamiliar terms here and link to this page rather than
re-explaining them. Who *owns* each noun is in the
[Shared Noun Ownership Map](ownership-map.md). Authored shared schema types live
under [`schemas/`](../../schemas/README.md); doctrine nouns and composition roles
do not, by themselves, introduce schema types.

For the app-to-WARP noun mapping used by individual apps, see the
[App Noun Map](app-noun-map.md). That page is a per-app coordination aid; this
page is the shared vocabulary.

## Core temporal vocabulary

These entries describe the temporal model and its runtime roles. `Lane`,
`Worldline`, `Strand`, and `Braid` are doctrine nouns rather than authored shared
schema types; schemas carry temporal references through fields such as `laneId`
and `frameIndex`. Nouns with authored family definitions appear in the next
section.

| Term | Correct use | Common mistake |
| --- | --- | --- |
| `Lane` | Generic temporal carrier across canonical and speculative cases. | Using `worldline` as if it names every lane kind. |
| `Worldline` | A canonically admitted lane. | Teaching every speculative or plural object as a worldline. |
| `Strand` | A speculative lane with overlay/projection semantics. | Treating it as a frozen fork or as mere UI state. |
| `Braid` | A plural composition over lanes. | Treating it as "just a merge result waiting to happen." |
| `Footprint` | The local site-definition object (subject anchors, read/write/affect/reintegration boundaries). | Reducing it to "things read and written." |
| `Witness` / `Receipt` | Distinct evidence roles around lawful admission or publication; their canonical definitions are in the [authored receipt family](#authored-shared-nouns) below. | Treating them as interchangeable or optional metadata. |
| `Reading` | An observer-relative emitted result. | Treating it as the substrate itself. |
| `ObserverSpec` | An authored get-side declaration. | Treating a query DTO as the whole observer. |
| `ObserverInstance` | A hosted runtime observer with current state. | Collapsing it into the spec or the emitted reading. |
| `ContinuumRuntime` | Any sibling implementation that can publish, admit, observe, export, and import witnessed causal history per Continuum families and admission laws. | Treating Echo and `git-warp` as hot/cold halves of one privileged machine. |
| `RuntimePosture` | Deployment characteristics (latency, durability, hosting, archival, browser placement, offline support). | Treating posture as protocol ontology or assigning fixed roles. |

## Observation and equivalence

**Equivalence is a relation between histories under an optic.** An unqualified
claim that two histories are equivalent is incomplete. The optic is part of the
proposition itself.

[`Reading`](#core-temporal-vocabulary) is defined above. These entries introduce
no schema types. The contract for exchanging such claims is still
[proposed](../explanation/observer-relative-equivalence.md).

| Term | Correct use | Common mistake |
| --- | --- | --- |
| `Optic` | The lawful envelope around a projection: projection, focus boundary, local rewrite, witness and reintegration. Its read side, the projection under a fixed basis, aperture, budget and law, yields a reading. | Equating the optic with its projection, or inferring what may be written from what is read. |
| Equivalent under an optic | Two histories whose canonical readings under one identified and versioned optic are equal, within a stated scope. | Saying "same history", or counting two refused or unavailable readings as equal. |
| Refinement (of optics) | A finer optic refines a coarser one when equal fine readings imply equal coarse readings across a declared domain. | Using "refinement" without saying whether optics, contracts, witness cores or receipt shells are ordered. |
| Joint reading | The tuple of several optics' readings of the same history on the same basis; it can single out one history among the declared candidates when no single optic does. Two histories that every one of the optics reads alike stay indistinguishable. | Assuming that readings approved one by one are harmless together, or confusing it with feeding one optic's output into another. |

## Authored shared nouns

These nouns exist as authored types today. The authored home is the GraphQL
family; per-noun evidence and compatibility status are in the
[Contract Family Registry](../contract-family-registry.md).

### Receipt family — [`continuum-receipt-family.graphql`](../../schemas/continuum-receipt-family.graphql)

| Noun | Meaning |
| --- | --- |
| `Receipt` | The operational envelope around one realized rewrite. |
| `DeliveryObservation` | Delivery outcome adjacent to a receipt; not the same thing. |
| `Witness` | Minimal semantic residue for a receipt; not the receipt itself. |
| `Capability` | A declaration surface (scope + resource), not runtime policy by itself. |

### Settlement family — [`continuum-settlement-family.graphql`](../../schemas/continuum-settlement-family.graphql)

| Noun | Meaning |
| --- | --- |
| `SettlementRequest` | A request to settle a source lane into a target lane. |
| `SettlementDelta` | Transported suffix comparison window between lanes. |
| `ImportCandidate` | An admissible imported-suffix claim. |
| `ConflictArtifact` | A published artifact for a non-trivial failure to import cleanly. |
| `SettlementDecision` | One ordered judgement inside a settlement plan. |
| `SettlementPlan` | The plan shell over plural decisions. |
| `SettlementResult` | The published settlement outcome (adjacent to reintegration detail, not identical to it). |

### Neighborhood-core family — [`continuum-neighborhood-core-family.graphql`](../../schemas/continuum-neighborhood-core-family.graphql)

| Noun | Meaning |
| --- | --- |
| `NeighborhoodCore` | Shared publication of a local admitted situation around an anchor lane and frame; not the whole braid witness. |
| `NeighborhoodParticipant` | One participant in the published local-site geometry. |
| `AdmissionOutcomeKind` | The shared admission outcome ladder: `DERIVED`, `PLURAL`, `CONFLICT`, `OBSTRUCTION`. |

### Runtime-boundary family — [`continuum-runtime-boundary-family.graphql`](../../schemas/continuum-runtime-boundary-family.graphql)

| Noun | Meaning |
| --- | --- |
| `IntentEnvelope` | Set-side intent carrier; not a mutation definition and not an admission result. |
| `TickResult` | Immediate admission-result family; not the later reading. |
| `ObserverPlan` | The observer plan family; not the observer instance. |
| `ObservationRequest` | A request for one observer-relative reading. |
| `ReadingEnvelope` | An observer-relative reading carrying payload identity plus evidence status. |
| `ContinuumEvidenceStatus` | Union separating `ContinuumNativeEvidence` from `TranslatedSubstrateEvidence`. |
| `WitnessedSuffixShell` | Compact source-suffix evidence; not a patch list. |
| `CausalSuffixBundle` | The transport/import question; not a materialized state snapshot. |
| `TransportEvidence` | [Comparison before import](../invariants/transport.md) yields a `TransportedFamily` or a `TransportObstruction`. |
| `ImportOutcome` | A distributed suffix-admission result wrapping novelty posture. |

## WARPSpace composition

These entries describe composition roles and their relationships. They reuse the
shared nouns above and do not introduce schema types or establish implementation
support. Continuum owns the shared vocabulary; the
[Shared Noun Ownership Map](ownership-map.md) distinguishes semantic ownership,
authored homes, runtime truth, and product ownership.

Language definitions, component-local artifact formats, and implementations
remain with their owning components, subject to the shared contracts they
implement. The [Warp CLI reference](../../apps/warp/README.md) describes the
available tooling; a glossary entry does not imply a command or validator exists.

The diagrams below show how the terms relate. They are illustrations, not
schemas: they add no fields, tables or tooling, and the tables that follow
remain the definitions.

*Figure 1. Composition roles and their relationships.*

```mermaid
erDiagram
    WARPSPACE ||--|| MANIFEST : "is declared by"
    MANIFEST ||--o| LOCK : "resolves to"
    LOCK ||--|| CONSTELLATION : records
    WARPSPACE }o--|| ENVIRONMENT : "is realized in"
    CONSTELLATION ||--o{ RUNTIME : selects
    CONSTELLATION ||--o{ TOOLCHAIN : selects
    CONSTELLATION ||--o{ APPLICATION : selects
    CONSTELLATION ||--o{ LAWPACK : selects
    RUNTIME }o--|| CONTINUUM_RUNTIME : "implements role of"
    TARGET_PROVIDER ||--o{ TARGET_PROFILE : supplies
    TOOLCHAIN }o--o{ TARGET_PROVIDER : uses
    APPLICATION }o--o{ CONTRACT : "declares or uses"
    TOOLCHAIN ||--o{ ARTIFACT : produces
    ARTIFACT ||--o| OPERATION_PACKAGE : "may be"
    OPERATION_PACKAGE }o--|| TARGET_PROFILE : "is compiled against"
    OPERATION_PACKAGE }o--o{ RUNTIME : "is presented to"
    DEPENDENCY_PACKAGE }o--o{ OPERATION_PACKAGE : "may distribute"
```

*Figure 2. Contract kinds. Both are contracts; neither becomes the other without
an explicit translation.*

```mermaid
classDiagram
    class Contract {
        obligations at a boundary
    }
    class InterfaceContract {
        exchanged data shapes
        declared boundary obligations
    }
    class Lawpack {
        name and version
        schemas
        obstruction definitions
        law declarations
    }
    Contract <|-- InterfaceContract
    Contract <|-- Lawpack
```

*Figure 3. From source to execution. Each arrow is a separate step with its own
evidence; succeeding at one does not establish the next.*

```mermaid
flowchart LR
    S[Application source] -->|compile with Toolchain| P[Operation Package]
    P -->|check against Target Profile| V{Verified?}
    V -->|yes| A{Admitted by Runtime?}
    V -->|no| R1[Refused]
    A -->|yes| X[Invocations executed]
    A -->|no| R2[Refused]
    X --> E[Receipts and evidence]
```

*Figure 4. Identity, selection and evidence over time. A changed selection needs
its own evidence.*

```mermaid
stateDiagram-v2
    [*] --> Declared: Manifest authored
    Declared --> Resolved: Lock written
    Resolved --> Checked: checks run on this selection
    Checked --> Evidenced: passing result recorded with scope
    Checked --> Resolved: failed or inconclusive
    Evidenced --> Resolved: selection changed
```

### The WARPSpace and its pins

| Term | Correct use | Common mistake |
| --- | --- | --- |
| `WARPSpace` | A declared composition of components, their relationships, and the configuration used to realize and work with them; its selections can be resolved, recorded, and checked together. | Making successful verification a prerequisite for being a WARPSpace, or equating the composition with a checkout layout, repository topology, or container. |
| `Manifest` | The authored declaration of a WARPSpace's components, relationships, and configuration, recorded in `warpspace.toml`; it may already select exact revisions. | Treating authored selections as a resolved lock or assuming a manifest requires floating versions. |
| `Lock` | The resolved selection record for a manifest, serialized in `warpspace.lock.json`, using the identities and configuration supported by its schema. | Assuming every build input or produced artifact is recorded, or treating a source revision as the content digest of a built artifact. |
| `Constellation` | The resolved composition of components and their identities recorded by a lock. | Reducing it to source revisions alone or treating its existence as evidence that its components work together. |
| `Environment` | The context in which components are built, checked, or run, such as a local host or devcontainer. | Equating the environment with the selected `ContinuumRuntime`, or making a machine-local path part of canonical component identity. |

### Components and artifacts

| Term | Correct use | Common mistake |
| --- | --- | --- |
| `Runtime` | The WARPSpace role occupied by a selected and pinned implementation of [`ContinuumRuntime`](#core-temporal-vocabulary); protocol conformance and application compatibility remain evidence-backed claims. | Defining the role as Echo specifically, or assuming all implementations support the same operation packages. |
| `Toolchain` | The selected tools used to transform, generate, build, and check source and artifacts; an Ambyte compiler may be one component. | Reducing every toolchain to one compiler or assuming every toolchain produces operation packages. |
| `Target Profile` | The identified compatibility contract against which an operation package is compiled and checked, as defined by the owning target specification. | Equating the profile with a runtime revision or host platform, or treating a profile identifier match as sufficient evidence of application compatibility. |
| `Target Provider` | An implementation of target-facing tooling interfaces that supplies target profiles and associated resources for building and checking artifacts; its owning specification defines the interface and contents. | Treating the provider, the profile it supplies, and the runtime that executes supported operations as interchangeable. |
| `Application` | A system assembled from the source, contracts, configuration, interfaces, and host integration needed to provide a user or system capability. | Reducing the application to one Ambyte module or operation package, or requiring every application to use Ambyte. |
| `Artifact` | A produced or published object in a defined format, such as generated source, an operation package, or a verification result; a content-pinned artifact is identified by its format-defined digest. | Assuming every artifact is executable or that a filename, source revision, or version label identifies its exact contents. |
| `Operation Package` | A compiled execution artifact, with the metadata and evidence required by its format, presented to a supporting runtime for checking and admission against an identified target profile. | Assuming compilation guarantees admission, execution, or acceptance of every invocation. |
| `Dependency Package` | A distribution or resolution unit consumed through dependency tooling, such as an npm package or Cargo crate, including local or workspace packages. | Treating a distribution unit as an operation package merely because it contains executable code. |
| `Dependency` | A relationship expressing that one component requires another component or artifact; the required object may be a lawpack, runtime, toolchain component, or dependency package. | Restricting dependencies to npm packages and crates, or treating the relationship as an exclusive artifact kind. |

### Contracts

| Term | Correct use | Common mistake |
| --- | --- | --- |
| `Contract` | A declared set of obligations at a boundary between components; name the specific kind when interpretation, validation, or enforcement depends on it. | Treating every contract as an interface schema or assuming the declaration enforces itself. |
| `Interface Contract` | A contract describing a component interface, including exchanged data shapes and explicitly declared boundary obligations; a shared GraphQL schema is one expression of it. | Equating schema availability or code generation with implemented boundary validation. |
| `Lawpack` | A named, versioned domain contract bundle containing the schemas, obstruction definitions, and law declarations supported by its owning format, which also defines its identity, interpretation, and enforcement obligations. | Restricting lawpacks to application ownership or assuming every declared law is enforced by every selected toolchain and runtime. |

An application may supply its own lawpacks or use shared lawpacks. A runtime may
also supply a lawpack. Ownership, reuse, and dependency relationships do not
change the contract kind.

### Rules for these terms

**Identity, compatibility, and evidence answer different questions.** Revisions
and digests identify particular inputs or artifacts. Compatibility concerns
whether identified components satisfy the required boundary contracts.
Verification evidence records which claims were checked, by which procedure,
under which conditions, and with what outcome. Exact pins alone do not establish
compatibility or correctness.

**Verification claims have a scope.** Describing a constellation as verified or
proven identifies the exact selection, the checks performed, their relevant
conditions, and the resulting evidence. The claim covers those checks and the
integration relationships they exercise; it does not establish arbitrary
application correctness. A missing, failed, or inconclusive result is not a
passing result. Evidence for one selection does not automatically establish a
claim about a changed selection. The existing
[evidence and compatibility rules](../DOCUMENTATION_POLICY.md#11-evidence-and-contract-documentation)
govern these claims; this glossary adds no new evidence status or proof format.

**Runtime compatibility is separate from the shared runtime role.** Implementing
`ContinuumRuntime` does not establish support for operation packages. Support
for an application's target profiles, contract obligations, and applicable
admission requirements needs its own evidence. An incompatible selection cannot
be reported as compatible, and unknown support remains unverified. Naming this
requirement does not claim that WARPSpace tooling already detects every mismatch.

**Compilation, verification, admission, and execution remain distinct.**
Producing an operation package does not establish that a selected runtime
supports it, will admit it under its configuration, or will accept every
invocation. The applicable component specifications define those checks.

**Contract kinds carry different obligations.** An interface contract and a
lawpack may contain overlapping information without becoming interchangeable.
Any claimed translation requires defined semantics and evidence for the
obligations it claims to preserve. Selecting a lawpack does not establish that
its enforcement obligations are implemented, and changing its selection does
not itself migrate or reinterpret persisted state.

**Reproducibility is scoped to recorded inputs and conditions.** Source
revisions, dependency resolutions, toolchain identities, artifact digests, and
relevant environment configuration contribute different parts of the evidence.
A source pin or devcontainer reference alone does not establish a complete
build-input closure. Local mount paths are environment configuration rather than
canonical component identity; environment choices that can affect outputs still
matter to a reproducibility claim.

**Use qualified names where the distinction matters.** Qualify an ambiguous
`package` as an operation package or dependency package. Use the canonical term
when naming a composition role; ordinary descriptions such as workspace,
configuration, schema, artifact, or engine remain valid when they preserve the
distinction. An operation package is an artifact, and a dependency package may
distribute one; the distribution and execution roles remain distinct.

### Version 1 compatibility

The glossary does not reinterpret existing manifest or lock keys.

| Existing `warpspace.toml` key | Version 1 status in repository code |
| --- | --- |
| `[runtime.default]` / `[runtimes]` | `[runtime.default]` defines the devcontainer environment profile (`image`, `mount`, `env`) in `apps/warp/src/warpspace.mjs`; `[runtimes]` records target participation (`echo`, `git_warp`, `warp_ttd`) in `apps/warp/src/init.mjs`; top-level `[runtime]` is parsed as an unvalidated table. The glossary's `Runtime` role does not reinterpret these keys. |
| `[contracts]` | Two unvalidated shapes exist in v1: `apps/warp/src/init.mjs` writes `[contracts]` with a `root` directory path, while `docs/warpspaces/jedit-echo-dev.toml` declares named `[contracts.<id>]` entries (`repo`, `schema`, `generator`). Neither shape is settled by the glossary. |
| `[packages]` / `[install].packages` | `parseWarpspaceToml` accepts `[packages]` as an unvalidated top-level table without establishing a schema, while `apps/warp/src/init.mjs` writes `packages` as a path under `[install]`. The glossary introduces no new `[packages]` semantics. |

Any new key, renamed key, or changed meaning requires an explicit schema change
and compatibility policy. The same principle applies to corresponding lock
fields. These definitions introduce no new manifest sections, digest fields,
dependency-resolution features, automatic translations, or state migrations.

## Banned collapses

Keep these concepts distinct:

- mutation operation ≠ compiled intent envelope
- intent envelope ≠ admission result
- admission result ≠ later observer reading
- observer spec ≠ observer instance
- checkpoint marker ≠ every substrate replay checkpoint
- neighborhood publication ≠ full braid witness
- settlement result ≠ full reintegration detail
- translated substrate evidence ≠ native Continuum witness
- witness ≠ receipt
- equivalent under an optic ≠ the same history
- equivalent readings ≠ permission to write, restore or discard
- every candidate distinguishable ≠ the realized history identified
- runtime ≠ environment
- `ContinuumRuntime` implementation ≠ demonstrated support for an application's operation packages
- target profile ≠ target provider ≠ runtime implementation
- operation package ≠ dependency package
- dependency relationship ≠ required component
- interface contract ≠ lawpack
- manifest ≠ lock
- component identity ≠ compatibility evidence
- successful compilation ≠ runtime admission
- changed lawpack selection ≠ state migration

## Stable wire names that are not ontology

Already-public names; keep them stable where they exist, but read them correctly
and do not build new doctrine on them.

| Wire noun | Read it as |
| --- | --- |
| `state_root` | materialization root hash |
| `snapshot` / `WarpSnapshot` | full replacement / materialized frontier snapshot |
| `worldlineId` | canonical-lane identifier in surfaces that only publish the canonical case |
