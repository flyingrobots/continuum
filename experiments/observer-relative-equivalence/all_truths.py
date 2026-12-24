"""Regression control: each of the 36 histories in turn is the realized one.

Two properties of a joint reading are decided as two separate Axio obligations:
  global-distinguishability  every candidate has its own reading
  realized-identifiability   exactly one candidate has the realized reading
The first implies the second. The shipped trial never separates them; this does.
Readings come from the simulator, expected values from closed_forms.py.
"""
import csv
import io
import sys
from collections import Counter
from hashlib import sha256
from pathlib import Path

from closed_forms import HISTORIES, TESTIMONY, candidates, partition
from lab import digest, encode, worker
from numeric_domain import evaluate
from projection import profiles, project

NAMES = ['James', 'Fable', 'Astra', 'Pip', 'Luna']
GLOBAL, REALIZED = 'global-distinguishability', 'realized-identifiability'
SOUND = ['inventory', 'partition']
# Stated by the owner from his own run, not taken from this script.
STATED_PAIRS = {(0, 24): 8, (4, 24): 8, (8, 16): 8, (8, 24): 8, (12, 16): 8, (12, 24): 8}
STATED_CLASSES_0_24 = {1: 8, 2: 8, 3: 4}
STATED_REFUSALS = {(0, 24): 8, (4, 24): 4, (8, 16): 4, (8, 24): 4, (12, 16): 2, (12, 24): 2}

def label(mask):
    return '+'.join(n for i, n in enumerate(NAMES) if mask >> i & 1) or 'none'

def decide(report, laws, required, omit=None):
    """Ask the research evaluator; return its state per obligation and its verdict."""
    head = digest(report)
    subject = dict(repository='flyingrobots/continuum', pull_request='simulation',
                   target=report['optics'], base=digest(profiles), head=head,
                   integration='all-truths-v1')
    code, receipt = evaluate(dict(
        schema='axio.m0.2.input/1', subject=dict(subject, id=head),
        context=dict(evaluation_tick=2, window_start_tick=0, window_end_tick=2,
                     trusted_producers={k: ['closed-form'] for k in required},
                     trusted_grant_issuers=[]),
        policy=dict(id='all-truths/v1/' + '+'.join(required), semantics='baseline',
                    required=required, dependencies=[], exception_allowed=[]),
        grant=None,
        observations=[dict(subject, identity=f'{k}-{head}', obligation=k,
                           producer='closed-form', tick=1, attempt=1, collection='complete',
                           outcome='success' if laws[k] else 'failure')
                      for k in required if k != omit]))
    if code:
        raise SystemExit(receipt)
    states = {o['id']: o['state'] for o in receipt['obligations']}
    return states, receipt['effective_eligibility'], receipt

def expect(condition, message):
    if not condition:
        raise SystemExit(message)

views = {}
for history in HISTORIES:
    for mask in range(32):
        view = tuple(f(history) if mask >> i & 1 else None for i, f in enumerate(TESTIMONY))
        # closed_forms doubles positions; the solver takes the endpoint in metres.
        views[history, mask] = view[:4] + (None if view[4] is None else view[4] // 2,)
distinct = sorted(set(views.values()), key=str)
inventories = dict(zip(distinct, worker([list(v) for v in distinct])))
readings = {v: {o: [encode([project(c, n) for i, n in enumerate(NAMES) if o >> i & 1])
                    for c in rows] for o in range(32)} for v, rows in inventories.items()}

receipts, separated, example = sha256(), [], None
refusals = {}
for history in HISTORIES:
    for w in range(32):
        rows = inventories[views[history, w]]
        realized = [tuple(c['parameters']) for c in rows].index(history)
        fitting = candidates(history, w)
        for o in range(32):
            keys = readings[views[history, w]][o]
            groups = [keys.index(k) for k in keys]
            found = (len(rows), len(set(groups)), groups.count(groups[realized]))
            expected = partition(fitting, o)
            laws = {'inventory': [tuple(c['parameters']) for c in rows] == fitting,
                    'partition': groups == expected,
                    GLOBAL: found[1] == found[0], REALIZED: found[2] == 1}
            report = dict(realized=list(history), testimony=label(w), optics=label(o),
                          inventory=digest(rows), partition=groups)
            states, _, receipt = decide(report, laws, SOUND + [GLOBAL, REALIZED])
            receipts.update(encode(receipt))
            want = {'inventory': 'met', 'partition': 'met',
                    GLOBAL: 'met' if len(set(expected)) == len(fitting) else 'failed',
                    REALIZED: 'met' if expected.count(expected[fitting.index(history)]) == 1
                    else 'failed'}
            expect(states == want, f'{history} {w}/{o}: {states}')
            if states[GLOBAL] != states[REALIZED]:
                expect(states[REALIZED] == 'met', 'global without individual is impossible')
                separated.append([w, o, label(w), label(o), *history, *found,
                                  sum(keys.count(k) == 1 for k in keys)])
                example = example or (report, laws)
                # Every candidate a mechanism would refuse if it withheld unique readings.
                refused = separated[-1][-1]
                expect(refusals.setdefault((w, o), refused) == refused, 'refusal class varies')

pairs = Counter((r[0], r[1]) for r in separated)
expect(pairs == STATED_PAIRS, f'pairs differ from the stated figures: {pairs}')
sizes = Counter(Counter(partition(HISTORIES, 24)).values())
expect(sizes == STATED_CLASSES_0_24, f'classes differ from the stated figures: {sizes}')
expect(refusals == STATED_REFUSALS, f'refusal classes differ: {refusals}')

# Control: where only one property holds, neither policy can stand in for the other.
report, laws = example
for required, omit, verdict in [([REALIZED], None, True), ([GLOBAL], None, False),
                                ([GLOBAL, REALIZED], None, False), ([GLOBAL], GLOBAL, False)]:
    _, eligible, _ = decide(report, laws, SOUND + required, omit)
    expect(eligible is verdict, f'{required} omitting {omit}: {eligible}')

table = io.StringIO()
out = csv.writer(table)
out.writerow('witness_mask optics_mask testimony observers start kick acceleration rate '
             'candidates groups remaining refusal_class'.split())
out.writerows(sorted(separated))
cells = len(HISTORIES) * 1024
# The receipts would fill tens of megabytes, so only a digest of their stream is kept.
summary = dict(evaluations=cells, receipts_sha256=receipts.hexdigest())
for name, data in [('identified-only.csv', table.getvalue().encode()),
                   ('all-truths.json', encode(summary))]:
    if sys.argv[1:] == ['generate']:
        Path(name).write_bytes(data)
    elif Path(name).read_bytes() != data:
        raise SystemExit('Replay mismatch ' + name)
print(cells, 'cells;', len(separated), 'identify the realized history only;', dict(pairs))
