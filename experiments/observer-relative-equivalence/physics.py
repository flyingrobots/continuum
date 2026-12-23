"""Public finite law family. Position in quarter-metres, velocity in half-metres/sec."""
from itertools import product
from hashlib import sha256
from jcs import canonicalize_bytes as encode

def digest(x):
    return sha256(encode(x)).hexdigest()

def simulate(p):
    start,kick,a,rate=p
    x=4*start
    v=2*kick
    trace=[]
    for tick in range(1,5*rate+1):
        before=[x,v]
        x+=2*v//rate + 2*a//(rate*rate)
        v+=2*a//rate
        trace.append([tick,rate,a,before,[x,v]])
    return trace

def samples(trace):
    return [after[0] for i,r,a,before,after in trace if i%r==0]

def observations(p):
    return [*p,samples(simulate(p))[-1]//4]

def reconstruct(w):
    candidates=[]
    for p in product([0,5,10],[1,2,3],[2,4],[1,2]):
        if all(v is None or v==f for v,f in zip(w,observations(p),strict=True)):
            t=simulate(p)
            candidates.append(dict(parameters=list(p),ticks=t,projection=samples(t)))
    return candidates

if __name__=='__main__':
    import json,sys
    for line in sys.stdin:
        print(encode(reconstruct(json.loads(line))).decode())
