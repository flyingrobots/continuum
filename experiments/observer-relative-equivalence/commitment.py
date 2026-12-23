"""Addition: a retained commitment is information.

Give the solver the sealed digest as well as the testimony. The digest alone then
selects one candidate for every witness subset, the empty subset included.
"""
import json
from pathlib import Path
from physics import digest, reconstruct

trial = json.loads(Path('trial.json').read_text())
facts = trial['witnesses']
for mask in range(32):
    candidates = reconstruct([v if mask >> i & 1 else None for i, v in enumerate(facts)])
    matches = [c['parameters'] for c in candidates if digest(c['ticks']) == trial['sealed']]
    if matches != [facts[:4]]:
        raise SystemExit(f'mask {mask}: the digest selected {matches}')
print('The sealed digest selects the realized history for all 32 witness subsets')
