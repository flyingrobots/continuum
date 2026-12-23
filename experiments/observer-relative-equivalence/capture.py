"""Run in a fresh directory to make a DIFFERENT trial. No trace is written."""
from physics import *
from pathlib import Path
import sys
p=list(map(int,sys.argv[1:]))
if len(p)!=4 or any(x not in d for x,d in zip(p,[[0,5,10],[1,2,3],[2,4],[1,2]])):
    raise ValueError('expected start kick acceleration rate')
trace=simulate(p)
with Path('trial.json').open('xb') as f:
    f.write(encode(dict(witnesses=observations(p),sealed=digest(trace),
                        semantic=digest(samples(trace)))))
