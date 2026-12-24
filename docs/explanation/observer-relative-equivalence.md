---
title: Observer-relative equivalence (proposed)
status: proposed
---

# Observer-relative equivalence (proposed)

> **Status: proposed — a comparison contract for review, not an implemented one.** Nothing on this page is in `schemas/`, and no runtime or native Axio profile implements it. The owner decided four questions about it on 2026-12-23; they are [listed below](#owner-decisions-of-2026-12-23). The experiment behind it is synthetic. The four terms it depends on are in the [glossary](../reference/glossary.md#observation-and-equivalence).

This page answers one question: what must a claim that two histories are equivalent say before anyone can check it? It is for maintainers of sibling runtimes, for tools that compare histories, and for reviewers of such claims.

## The claim

Luna says the ball reached 40 metres. James asks which path it took. Pip asks how many ticks elapsed. All three can give correct, different answers to "did we recover the history?"

**Equivalence is a relation between histories under an optic.** An unqualified claim that two histories are equivalent is incomplete. The optic is part of the proposition itself.

The [full reference](../../README_FULL.md#core-ideas-in-simple-terms) describes an observer through basis, aperture, budget and law. This proposal adds an optional comparison claim to that boundary. It does not prescribe how a runtime stores history or change an existing wire format.

**Decided by the owner, 2026-12-23.** Every equivalence claim about histories and their readings binds the readings compared, the optic that produced them, the version of that optic and the scope of the comparison. A claim that lacks one of these is incomplete.

The decision does not reach other kinds of equivalence, which answer other questions and need other qualifications:

| Question | Required qualification |
| --- | --- |
| Do these histories appear equivalent? | Under which optic? |
| Are these witnesses interchangeable? | For which purpose and at which layer? |
| Do these executions behave equivalently? | Under which inputs and observation contract? |

Keep execution identity, observational agreement and authorization independent.

## Separate testimony from perception

A contributor of testimony supplies a fact to reconstruction. An observer applies an optic to the surviving histories. Either role can be played by the same Kitten. Changing the optic never changes which histories survive. Adding testimony can change them.

Let C be the finite set of complete histories consistent with the accepted testimony and a declared law family. Freeze C before applying any optic. Define the read side of optic O as a deterministic projection P under a fixed basis, aperture, immutable memory snapshot, law, budget and sampling contract. For histories in its authorized, completely evaluated domain:

```text
h ~O k    iff    canonical(P(O,h)) = canonical(P(O,k))
```

Equality partitions the domain into classes. One class across a nonempty C means every candidate agrees under O. Two or more classes mean O can distinguish some candidates. Neither result alone identifies which history occurred. An empty C signals inconsistent evidence. An unavailable projection, denial, incomplete inventory or depleted budget withholds the claim. Two denials do not establish equivalence.

Only the read operation participates. Equivalent reads imply nothing about which writes are permitted or what their consequences will be. An observer with evolving private memory must pin its initial context and transition law or abstain from replayable comparison.

## Three properties, not one

A statement about what an optic shows can mean three different things. Each needs its own claim and its own evidence.

| Property | Statement | Depends on |
| --- | --- | --- |
| Observer-relative equivalence | These particular histories h and k have the same reading under O. | O, h and k |
| Global distinguishability | Every candidate in C has its own reading under O. | O and C |
| Individual identifiability | Exactly one candidate in C has the reading of the history that occurred. | O, C and the realized history |

Global distinguishability implies individual identifiability. The reverse fails. Suppose the ball started at 0 metres with kick 1, acceleration 2 and one tick per second, and no testimony survives. Luna and Pip together then sort the 36 candidates into 20 classes, so many candidates still look alike, yet only one candidate has the reading they actually obtained.

So whether a disclosure identifies a history can depend on which history is the actual one. A check made before the reading is known has to consider every reading that could occur.

An evaluator must decide global distinguishability and individual identifiability as separate obligations. A receipt for one is not evidence for the other.

## Portable comparison contract

| Required binding | Purpose |
| --- | --- |
| Readings | Identify the readings compared, with a reading commitment for each history. |
| Subject and scope | Identify lineage, worldline, basis, interval, endpoint convention and the specific inventory or pair. |
| Optic identity and version | Pin observable fields, aperture, law, context, units, time alignment, precision, budget and treatment of missing samples. |
| Authorization | Establish permission to compute and separately permission to disclose the result. Never publish bearer credentials. |
| Projection | Define canonical typed readings or an explicitly reviewed translation from each runtime. For a plural reading, declare its [collection semantics](#comparing-plural-readings). |
| Evidence | Bind the input inventory, evaluator policy and provenance. |
| Result | State equivalent, distinguishable or withheld with authorized reasons. For distinguishable pairs retain a separating observation when disclosure permits. |

Compare across different runtimes only through a common contract. A runtime incapable of supplying an agreed sample must withhold unless the contract explicitly defines interpolation. Pin clock conversion and endpoint inclusion. If quantization is needed, use a canonical bucket rule: pairwise "within epsilon" can fail transitivity. Distinguish absent values from observations that were never authorized.

## Comparing plural readings

A runtime can return several observations for one reading. Plurality alone does not say how to compare them. They may be ordered or not, duplicates may matter or not, and they may be independent observations, exclusive possibilities or conflicting testimony.

**Decided by the owner, 2026-12-23.** A plural comparison requires declared collection semantics: ordering, multiplicity, identity and the treatment of alternatives, where each applies. The owner listed these modes as the minimum to define:

| Mode | Two plural readings are equivalent when they have |
| --- | --- |
| Sequence | the same elements in the same order |
| Set | the same distinct elements |
| Multiset | the same elements with the same multiplicities |
| Keyed | equivalent values under corresponding identities |
| Alternatives | equivalent admissible possibilities under declared semantics |

These names describe comparisons in this proposal. They are not schema values.

Conflicting readings keep their disagreement and their provenance, whatever the mode. Comparing two plural readings as equal does not choose a winner among their elements, and it does not replace the plural outcome that was published.

When the applicable semantics are not available, the comparison is withheld. A canonical encoding does not supply them: encoded as an array, an undeclared collection would be compared as a sequence without anyone having decided that.

## How optics compose

A finer optic refines a coarser one when equal fine readings imply equal coarse readings across the declared domain. A deterministic map from fine to coarse suffices. James's last sample gives Luna's endpoint. The reverse fails. Pip's tick rate and James's sampled positions are incomparable.

Never infer that A agrees with C because A agrees with B on position and B agrees with C on cadence. Equivalence is transitive only within one fixed relation. A finite campaign establishes refinement only on its tested domain unless an independent argument establishes it generally.

## Joint observation

A joint authorized reading groups by the tuple of its readings, taken from the same history on the same basis. It intersects their equivalence relations, so adding an optic can split classes and never merges them. **The resolution of an observer collective can exceed the resolution of every observer within it.** With no testimony, James alone leaves two candidates for the shipped trial and Pip alone leaves eighteen. Together they leave one.

This is a product of optics: parallel observation, side by side. Sequential composition, in which one optic reads the output of another, is a different operation and a separate experiment.

A joint projection may therefore disclose more than each party may learn alone. **Observation authority is compositional. Privacy guarantees may not be.** Before a disclosure, consider what an observer can derive by combining it with everything they already know. Scope joint disclosure to an explicit purpose, basis and observer set, and count the readings already disclosed.

**Decided by the owner, 2026-12-23.** The observer API contract gains a joint disclosure rule: that each reading may be disclosed does not establish that the combined reading may be. The combination needs its own decision. Authority to make each observation is a separate matter and does not answer it.

Being able to distinguish histories is not a reading. A collective learns which history occurred only by obtaining its readings.

## The experiment

A ball rolls for five seconds under constant acceleration. Two tick rates and 36 combinations of starting parameters are possible. Testimony bits 1, 2, 4, 8 and 16 reveal start, kick, acceleration, cadence and endpoint. The five comparison optics are deliberately independent of these roles. The [lab](../../experiments/observer-relative-equivalence/README.md) has the law, the scripts and the single command that rebuilds and checks every figure below.

| Observer | Authorized reading | Testimony sets with one class, of 32 |
| --- | --- | ---: |
| Luna | Position at second 5 | 18 |
| James | Position at seconds 1 through 5 | 14 |
| Fable | Velocity at second 5 | 16 |
| Pip | Ticks per second | 16 |
| Astra | Every canonical tick, including before and after state | 7 |

| Testimony | Candidates | Luna | James | Fable | Pip | Astra |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| None | 36 | 10 | 18 | 6 | 2 | 36 |
| Luna | 6 | 1 | 3 | 3 | 2 | 6 |
| Luna and James | 2 | 1 | 1 | 1 | 2 | 2 |
| Luna, James and Pip | 1 | 1 | 1 | 1 | 1 | 1 |

Cells count distinct readings. With Luna's testimony alone, starting at 0 with speed 3 and starting at 10 with speed 1 both reach 40 under acceleration 2. At second 1 they are at 4 and 12. This is a concrete separating observation for James. With testimony from Luna and James, five ticks and ten ticks yield identical whole-second readings. Pip still separates them.

### Every joint optic against every testimony set

Each of the 32 sets of optics was applied to each of the 32 testimony sets, 1,024 cells in all.

| Outcome for the shipped trial | Cells |
| --- | ---: |
| Testimony alone already leaves one candidate | 224 |
| The optics reduce several candidates to the actual one | 621 |
| Several candidates still match | 179 |

Of the 621 cells, 51 use one optic and 570 combine two or more, some of them with redundant members. A set is minimal when removing any member loses the identification. There are 21 minimal pairs and two minimal triples. Both triples are Fable, Pip and Luna: with no testimony, and with Astra's.

In the shipped trial, global distinguishability and individual identifiability coincide in all 1,024 cells, so that trial alone could not have shown the difference. A second campaign lets each of the 36 histories be the realized one, 36,864 cells. The two properties differ in 48 of them.

| Testimony | Optics | Masks | Cells | Refusal class |
| --- | --- | --- | ---: | ---: |
| None | Pip and Luna | 0/24 | 8 | 8 |
| Astra | Pip and Luna | 4/24 | 8 | 4 |
| Pip | Luna | 8/16 | 8 | 4 |
| Pip | Pip and Luna | 8/24 | 8 | 4 |
| Astra and Pip | Luna | 12/16 | 8 | 2 |
| Astra and Pip | Pip and Luna | 12/24 | 8 | 2 |

For masks 0/24 the 36 histories form 20 classes: eight of one history, eight of two and four of three. The last column is explained under [the disclosure mechanism](#the-disclosure-mechanism-is-itself-an-optic). This campaign is a permanent regression control.

## Evidence and Axio

An analytic enumeration checks the candidate set, and formula-derived values check the projections of the simulated ticks. Axio's bundled M0.2 Python research evaluator checks two mutually exclusive policies per comparison. Five nonwaivable obligations cover authorization, contract binding, inventory, readings and partition size.

The 160 comparisons produce 320 policy evaluations. Seven controls add 14. They substitute another optic with different or identical grouping, drop a history, fabricate a sample, deny access, omit a required observation or collapse a genuine distinction. Neither policy may qualify for any control. In particular a singleton inventory cannot be manufactured by deleting alternatives. The evidence contains privileged lab data and is not suitable as public messages.

**The adapter is trusted.** Axio does not parse the physics or verify a real runtime. The adapter computes every predicate, and the evaluator applies a policy to them. This is a trusted research adapter, and it must not be cited as a native Axio implementation. A native implementation would decode the readings and derive the predicates itself. It does not exist.

The lab has one law family, no private evolving memory, fixed ample budget and simulated authority. Native deployment requires independent policy and evidence provenance, mixed-runtime tests, budget exhaustion, denial and redaction tests and a separate authorization decision.

### Receipt binding

Every policy ID names the observer, projection, version and proposed verdict, for example `optics/Luna/endpoint/v1/equivalent`. Check effective eligibility before interpreting that proposed verdict. The subject ID binds the report containing the full contract and inventory digest. Verify the receipt with its bundle and recompute the report binding before relying on it. A bare "same history" claim is invalid.

With testimony from James and Luna, those two observers each group both remaining histories together. When the adapter receives James's contract for Luna's unchanged evidence, only the profile obligation fails on the equivalent policy. When only the policy ID is changed, the old receipt fails byte replay, but a fresh receipt for the relabelled policy can still be eligible. The consumer must pin the expected policy out of band and check the full contract binding. A self-consistent receipt cannot choose its own scope.

## Lessons from the independent review

**Available evidence changes the question.** The experiment withholds the original digest from reconstruction. Exposing it selects one candidate for all 32 testimony sets in this tiny domain, which the lab now reproduces. That is a different information set, even with no testimony at all. A retained commitment is information, for recovery and for disclosure. Keep benchmark seals separate from disclosure. Protect commitments, candidate counts and equivalence results as potentially revealing observations. A caller may have permission to receive a verdict without permission to see the readings.

**Reject packets individually.** An invalid or unauthorized contribution must not suppress independently valid evidence. Quarantine it, disclose only permitted diagnostics and continue. Authenticate before deduplication. Incompatible issuer-authenticated commitments in the same scope require dispute handling. The regression for this lesson belongs to Echo. It covers fixed fixtures and is not a general parser for hostile input.

**Pin each relationship.** Authorization, basis and resource identity must refer to the same comparison. Two separately valid facts can describe different files, epochs or branches. The same principle applies to file removal and replacement: require one atomic check binding current name generation, target file identity and expected content revision. Scope historical reads to the authorized basis.

## The disclosure mechanism is itself an optic

**The disclosure mechanism is itself an optic.** Its observable outcomes, including refusal and redaction, participate in the resulting equivalence partition.

A refusal is one more class. Suppose a mechanism refuses every reading that fits only one candidate. For masks 0/24 a refusal tells the observer that the history is one of eight. For masks 12/16 it leaves two. If the refused set had one member, the refusal would disclose the history it was meant to hide.

A refusal class of at least two members is therefore a necessary condition against exact identification under the declared model. It is not a sufficient condition for privacy, and this page makes no general privacy claim. Two histories may remain while the observer already holds one of them at 99.999 percent. Two distinct histories may expose the same sensitive fact.

### Research direction, outside this proposal

This proposal does not define a privacy enforcement system, and the lab has no code for one. The finding opens four separate questions:

- history identifiability: when does a disclosure single out a history;
- sensitive-attribute identifiability: when does it settle a sensitive fact although several histories remain;
- information gained through disclosure, given the observer's prior beliefs and earlier readings;
- information gained through refusal, given the same.

## Adoption

First publish the read-only profile as an experimental Continuum proposal. Require a second implementation to produce the same public reading from a different internal representation. Validate a real Echo trace against it, then add an independent Axio decoder. Never promote agreement under a coarse optic into permission to restore a transaction, rewrite a worldline or discard contrary evidence.

## Where this meets existing Continuum text

Some existing text already supports the proposal. [Observer collapse is not canonical collapse](../invariants/CONTINUUM.md) is the same rule as the last sentence above, and [policy identity must be explicit](../invariants/CONTINUUM.md#14-policy-identity-publication-invariant) matches receipt binding.

In other places the texts differ. The last column says what is settled and what is not.

| Topic | Existing text | This proposal | State |
| --- | --- | --- | --- |
| Meaning of "optic" | [The category note](../continuum-categories.tex) defines an optic as projection, focus boundary, rewrite, witness and reintegration, and warns against equating it with its projection. | Uses only the read side. | Resolved in the glossary: the optic is the whole; equivalence uses its projection. |
| What is compared | [The overview](../OVERVIEW.md#7-the-witness-ladder) says witness equivalence is purpose-indexed, not raw byte equality. | Compares histories under an optic, by equality of canonical readings. | Decided: both stand. Witness equivalence keeps its own qualification, by purpose and layer ([design record](../design/0013-witness-refinement-and-equivalence/README.md)). How it relates to optics is open research. |
| "Refinement" | The category note orders contracts, and the witness ladder orders witness cores and receipt shells ([design record](../design/0013-witness-refinement-and-equivalence/README.md)). In each, the refined side preserves more. | Orders optics by what they can distinguish. | Same direction, different objects. Always say which. |
| "Witness" | The authored noun is the semantic residue of a receipt. | The draft and the lab files call a party who states a fact a witness. | This page says testimony and contributor instead. |
| "Receipt" | The authored noun wraps one realized rewrite. | An Axio receipt records a policy decision. | Qualify as an Axio receipt. |
| "Withheld" | A refusal is an `Obstruction`, and an observation can also be plural or conflicting. | Withheld is a comparison result, not an observation outcome. | It should carry the obstruction that caused it. |
| Plural readings | `PluralObservation` in the [observer API contract](observer-api-contract.md#readings-and-observation-outcomes) holds an array and a plurality report, and declares no order, multiplicity or identity. [Plural outcomes](../invariants/CONTINUUM.md#12-shared-admission-outcome-invariant) may not become an apparent winner or a list without basis or participants. | Requires declared collection semantics. | Decided. Until the contract can declare them, comparing two plural observations is withheld. |
| `STATE_EQUIVALENT_DIFFERENT_WITNESS` | The [runtime-boundary family](../../schemas/continuum-runtime-boundary-family.graphql) publishes this import posture without naming an optic. | The posture requires an explicit optic and is incomplete without one. | Decided. The schema cannot express it yet and is unchanged here. |
| Observer fields | `ObserverPlan` has aperture, basis and state kind, but no budget, law or version field. | Requires all of them to be pinned. | The authored family cannot carry the full contract today. |
| Disclosure rules | The [observer API contract](observer-api-contract.md#revelation-posture) limits posture and aperture for each reading, while `observeMany` returns several at one coordinate. | Joint readings can disclose more than each alone. | Decided for the combination: it needs its own eligibility. The contract does not say so yet. What a refusal reveals has no rule. |

## Owner decisions of 2026-12-23

The owner, James Ross, answered the four questions this page had left open.

1. Every equivalence claim about histories and their readings binds the readings, optic, version and comparison scope. The existing witness equivalence, indexed by purpose and layer, is preserved. Its relationship to optics remains open research.
2. `STATE_EQUIVALENT_DIFFERENT_WITNESS` requires an explicit optic. An unqualified posture is incomplete.
3. The observer API contract gains a joint disclosure rule. Individual disclosure eligibility does not establish eligibility of the combined reading.
4. Plural comparison requires declared collection semantics, including ordering, multiplicity, identity and treatment of alternatives where applicable. Conflicts and provenance are preserved. The comparison is withheld when the applicable semantics are unavailable.

## Follow-up work

The decisions need changes in files this proposal does not touch. Until each is made, the existing text stands as written.

- **Runtime-boundary family.** `ImportOutcome` carries the posture as a bare `ImportNoveltyPosture` value, so it needs a way to name the optic, its version, the readings and the scope whenever the posture is `STATE_EQUIVALENT_DIFFERENT_WITNESS`. No authored family has an interchange form for the identity of an optic. [Bearing](../BEARING.md#optic-admission-coordination) holds back shared protocol contracts for optic admission until the path is proven in the owning repositories, so whether that restraint covers this identity must be settled first.
- **Observer API contract, joint disclosure.** Add the rule to its minimum laws. `observeMany` returns one outcome for each reading and has no outcome for the group, so it cannot yet report that every reading is eligible and the combination is not.
- **Observer API contract, plural readings.** Let a reading declare its collection semantics.
- **Observer plan.** `ObserverPlan` has no field for budget, law or version, so a claim cannot obtain all its bindings from it.
