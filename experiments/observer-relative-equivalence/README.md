# Observer-relative equivalence lab

Five seconds of a rolling ball's history are lost. This lab asks which histories still fit the surviving testimony, and which of those a given observer can tell apart. It is the experiment behind the proposed [observer-relative equivalence](../../docs/explanation/observer-relative-equivalence.md) contract, which holds the argument and the result tables.

## Run it

Use Python 3.12. The lab needs no other package.

```bash
python experiments/observer-relative-equivalence/verify.py
```

The command rebuilds every file in a temporary directory, runs every check, and compares the results with this directory. It takes about a minute and changes nothing in the checkout. CI runs the same command.

The three HTML files open locally in a browser and show precomputed results: `The-Missing-Middle.html` (what the testimony leaves), `Kitten-Optics.html` (five optics on the same histories) and `Optic-Composition.html` (every joint optic against every testimony).

To look at the bulk evidence, run a script in this directory with `generate`, for example `python lab.py generate` and then `python optics.py generate`. The evidence is ignored by Git.

## What is trusted, and what is not shown

```mermaid
flowchart LR
    T[Testimony] --> S[Solver<br/>physics.py]
    S -->|candidate histories| D[Adapter<br/>trusted]
    F[Closed formulas] -->|expected values| D
    D -->|obligation met or failed| E[Axio M0.2<br/>research evaluator]
    E --> R[Axio receipt]
```

- **The adapter is trusted.** It computes each predicate, such as "the inventory is complete" or "one class remains", and reports it as an observation. A wrong adapter would yield a wrong but well-formed receipt.
- **Axio's research evaluator decides over those predicates.** It applies the policy. It does not simulate the ball, parse a reading or check the physics.
- **No native Axio profile exists.** Nothing here shows that Axio can decode or decide observer-relative equivalence itself. That needs an independent decoder and its own evidence.
- **No runtime is involved.** The world is synthetic, authorization is simulated, and no Echo or `git-warp` trace is read. This is not evidence for any row of the [contract family registry](../../docs/contract-family-registry.md).

Expected values never come from the code under test. The solver integrates tick by tick; the expected values come from formulas evaluated from time zero (`oracle` in `lab.py`, `reference` in `projection.py`, and `closed_forms.py`). `manifest.sha256` is not an oracle. It pins replay: the digests for the original campaigns were taken from the evidence as the author delivered it, before this directory existed.

The solver and `oracle` use the same small set of possible parameters and the same canonical encoder, so they are not independent in those two respects. `closed_forms.py` shares no code with either, but it has the same parameter set by definition of the problem.

## The world

All 36 combinations of start (0, 5, 10 m), kick (1, 2, 3 m/s), acceleration (2, 4 m/s²) and tick rate (1, 2 Hz) are possible before testimony. The ball follows a frictionless one-dimensional law with constant acceleration, without spin, collision or noise. The shipped trial is start 5, kick 2, acceleration 2, rate 2.

| Bit | Name | Testimony about | Optic reads |
| ---: | --- | --- | --- |
| 1 | James | start, 5 m | position at seconds 1 to 5 |
| 2 | Fable | kick, 2 m/s | velocity at second 5 |
| 4 | Astra | acceleration, 2 m/s² | every tick, with the state before and after it |
| 8 | Pip | rate, 2 ticks per second | ticks per second |
| 16 | Luna | position at second 5, 40 m | position at second 5 |

The files call a testimony mask `witness_mask`. That "witness" is a party who states a fact, not the Continuum noun `Witness`; see the [glossary](../../docs/reference/glossary.md). A name has two independent roles, and the lab varies them separately.

A tick is `[index, rate, acceleration, before, after]`. State units are quarter-metres and half-metres per second, so all arithmetic is exact. Each solver run starts in a fresh process with only the public law and the selected facts. That is separation by procedure, not a sandbox.

### Numbers

The lab uses integers only. Everything it encodes or evaluates lies between -1 (an impossible endpoint that exercises the empty inventory) and 36,864 (the number of evaluations, in one summary). Histories, readings and evidence stay between -1 and 300, and the documents and receipts of Axio's evaluator contain no integer other than 0, 1 and 2.

The range matters because `jcs.py` writes an integer with all its digits, while RFC 8785 writes the nearest IEEE-754 double. The two agree for every integer up to 2^53 in magnitude and can differ beyond it. The defect belongs to Axio and is tracked in [axio#94](https://github.com/flyingrobots/axio/issues/94), so the copy here stays as it is. Instead, `numeric_domain.py` is the only way into `jcs.py` and `evaluator.py`: it refuses a float, or an integer outside the range above, before either sees it. `verify.py` reads each script's syntax and fails if one names Axio's encoder or evaluator itself. It guards against mistakes: a script that hides the access, for example with `getattr`, would pass. An extension may widen the range, but not past 2^53 - 1.

## The campaigns

| Script | Question | Output |
| --- | --- | --- |
| `lab.py` | What does each of the 32 testimony sets leave? | `runs/`, table [runs/results.csv](runs/results.csv) |
| `optics.py` | Which candidates can each of five optics tell apart? | `decisions/`, table [decisions/results.csv](decisions/results.csv) |
| `same_partition.py` | Can a receipt for one optic stand in for another with the same classes? | none |
| `compose.py` | What does each of the 32 joint optics tell apart, for each testimony set? | `evidence/`, table [matrix.csv](matrix.csv) |
| `all_truths.py` | What changes when any of the 36 histories is the realized one? | table [identified-only.csv](identified-only.csv) |
| `closed_forms.py` | Does a second calculation give the same matrix? | none |
| `commitment.py` | What does a retained digest give away? | none |
| `numeric_domain.py` | Is a number outside the lab's range refused? | none |
| `check_portable_html.py` | Are the HTML files the same bytes under Windows text defaults? | none |

`render.py`, `explorer.py` and `make.py` build the three HTML files. `capture.py` makes a different trial; copy the directory first and remove `trial.json`, because the explorer's labels and several checks are specific to the shipped one.

### What `lab.py` decides

Four policies are evaluated per testimony set, and exactly one must qualify. *Exact* requires one candidate whose digest equals the sealed original. *Semantic-only* requires several candidates that share the original's whole-second positions. *Multiple* requires at least two different sets of whole-second positions. *Inconsistent* requires no candidate, and an impossible endpoint exercises it. In five controls the evidence is damaged, and no policy may qualify: a candidate removed, a candidate duplicated, a sample changed, a wrong view, a missing observation.

### What `all_truths.py` controls

Two properties of a reading are easy to confuse. *Global distinguishability*: every candidate has its own reading. *Realized identifiability*: exactly one candidate has the reading of the history that occurred. The script decides them as two separate Axio obligations in all 36,864 cells (36 histories, 32 testimony sets, 32 optic sets). They differ in 48. In one such cell it also checks that a policy for the first property is refused, that a policy for both is refused, and that a policy with the first observation missing is refused, while the policy for the second qualifies.

The six pairs of masks, the eight cells in each, the class sizes for pair 0/24 and the sizes of the refusal classes are compared with figures the author stated from his own run. `refusal_class` in the table is the number of candidates a mechanism would refuse if it withheld every reading that fits only one candidate.

`compose.py` predates this ruling. It asks the two questions in two policies that share one obligation name, `claim`. It is kept as delivered.

### Two additions from checking the lab

These were added while bringing the lab here and are not part of the author's campaigns.

- `closed_forms.py` recomputes candidates, groups and remaining candidates from formulas, without the lab's code. All 1,024 rows of `matrix.csv` agree.
- `commitment.py` gives the solver the sealed digest. Each of the 32 testimony sets then ends with exactly one matching candidate, the empty set included. A retained commitment is information, for recovery and for disclosure.

## Extend it

Add a script, compare its results with values computed another way, list it in `STEPS` in `verify.py` and list any table worth reading in `PUBLISHED`. Then run `python verify.py record`, which rewrites the manifest and the published files, and review the difference: an unexpected change to an existing digest is a regression, not something to record. Add bulk output to `.gitignore`.

## Origin and licence

`evaluator.py` and `jcs.py` are unmodified copies from [flyingrobots/axio](https://github.com/flyingrobots/axio/tree/c475f48d36ab80a545b91564f78619c2ae5e1541/experiments/m0/candidates/python-baseline), directory `experiments/m0/candidates/python-baseline`, commit `c475f48d36ab80a545b91564f78619c2ae5e1541`. They are under the Apache License 2.0; [LICENSE.axio](LICENSE.axio) is Axio's copy of it. `verify.py` refuses to pass if either file changes.

| File | SHA-256 |
| --- | --- |
| `evaluator.py` | `a3df167894fecb239fc970cfacd2ef2d4e0268b37a9da9aee12c2a63013b6001` |
| `jcs.py` | `b7680f57e0b099556c4562326e88f941058edfc92cb0127b17d9e0e1274e1ff8` |

The other scripts are the author's, with small changes that leave all of the author's evidence and tables byte-identical. `optics.py` imports its projections from `projection.py` instead of repeating them. All of them now reach Axio's files through `numeric_domain.py`, the three HTML builders name their encoding and newline, and `make.py` keeps keyboard focus on its toggles. `verify.py`, `all_truths.py`, `closed_forms.py`, `commitment.py`, `numeric_domain.py` and `check_portable_html.py` were written here.

The regression for separately held testimony (`collective/`) belongs to Echo and is not in this directory.
