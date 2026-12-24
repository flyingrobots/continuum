"""Addition: recompute the joint-optic matrix from closed formulas alone.

Imports nothing from the lab, so it is a second calculation and not a replay.
Mask bits follow matrix.csv: James 1, Fable 2, Astra 4, Pip 8, Luna 16.
A history is (start, kick, acceleration, rate). Positions are doubled to stay integral.
"""
import csv
from itertools import product

HISTORIES = list(product((0, 5, 10), (1, 2, 3), (2, 4), (1, 2)))
SHIPPED = (5, 2, 2, 2)

def position(history, second):
    start, kick, acceleration, _ = history
    return 2 * start + 2 * kick * second + acceleration * second * second

TESTIMONY = [
    lambda h: h[0],            # James: start
    lambda h: h[1],            # Fable: kick
    lambda h: h[2],            # Astra: acceleration
    lambda h: h[3],            # Pip: rate
    lambda h: position(h, 5),  # Luna: endpoint
]
OPTICS = [
    lambda h: tuple(position(h, s) for s in range(1, 6)),  # James: whole seconds
    lambda h: h[1] + 5 * h[2],                             # Fable: final velocity
    lambda h: h,                                           # Astra: complete trace
    lambda h: h[3],                                        # Pip: ticks per second
    lambda h: position(h, 5),                              # Luna: endpoint
]

def select(functions, mask, history):
    return tuple(f(history) for i, f in enumerate(functions) if mask >> i & 1)

def candidates(realized, witnesses):
    """Histories that fit the testimony given about the realized one."""
    known = select(TESTIMONY, witnesses, realized)
    return [h for h in HISTORIES if select(TESTIMONY, witnesses, h) == known]

def partition(histories, optics):
    """For each history, the index of the first one with the same joint reading."""
    keys = [select(OPTICS, optics, h) for h in histories]
    return [keys.index(k) for k in keys]

def cell(realized, witnesses, optics):
    """Candidates, groups, and candidates that match the realized reading."""
    histories = candidates(realized, witnesses)
    groups = partition(histories, optics)
    return len(histories), len(set(groups)), groups.count(groups[histories.index(realized)])

if __name__ == '__main__':
    with open('matrix.csv', newline='') as f:
        rows = {(int(r['witness_mask']), int(r['optics_mask'])):
                (int(r['candidates']), int(r['groups']), int(r['remaining']))
                for r in csv.DictReader(f)}
    expected = {(w, o): cell(SHIPPED, w, o) for w in range(32) for o in range(32)}
    if rows != expected:
        raise SystemExit('matrix.csv differs from the closed formulas')
    print(len(rows), 'matrix rows agree with the closed formulas')
