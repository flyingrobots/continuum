"""Independent closed-form oracle + Axio M0.2 research integration."""
import csv,io,sys,subprocess,json,tempfile,shutil
from pathlib import Path
from itertools import product
from collections import Counter
import evaluator
from numeric_domain import encode, evaluate as decide
from hashlib import sha256

def digest(x): return sha256(encode(x)).hexdigest()
def emit(name,x):
    b=x if isinstance(x,bytes) else encode(x)
    p=Path('runs')/name
    if sys.argv[1:]==['generate']: p.write_bytes(b)
    elif b!=p.read_bytes(): raise ValueError('Replay mismatch: '+name)

def worker(views):
    # Separate directory and process. No trial, oracle, archive or result files copied.
    with tempfile.TemporaryDirectory() as d:
        for f in ('physics.py','jcs.py','numeric_domain.py'): shutil.copy(f,d)
        data=b''.join(encode(w)+b'\n' for w in views)
        b=subprocess.run([sys.executable,'-B','physics.py'],cwd=d,input=data,
                         capture_output=True,check=True).stdout
        return [json.loads(x) for x in b.splitlines()]

def oracle(w):
    # Evaluate the analytic trajectory from time zero, independently of tick integration.
    out=[]
    for x,u,a,r in product(range(0,11,5),range(1,4),(2,4),(1,2)):
        def state(i):
            return [4*x+4*u*i//r+2*a*i*i//(r*r),2*u+2*a*i//r]
        fields=[x,u,a,r,x+5*u+25*a//2]
        if any(v is not None and v!=fields[i] for i,v in enumerate(w)): continue
        ticks=[[i,r,a,state(i-1),state(i)] for i in range(1,5*r+1)]
        out.append(dict(parameters=fields[:4],ticks=ticks,projection=[state(i*r)[0] for i in range(1,6)]))
    return out

labels=['exact','semantic-only','multiple','inconsistent']
def evaluate(key,w,candidates,control=False):
    expected=oracle(w)
    projections={tuple(c['projection']) for c in candidates}
    n,k=len(candidates),len(projections)
    evidence=dict(view=w,candidates=candidates)
    sid=digest(evidence)
    emit(key+'-evidence.json',evidence)
    accepted=[]
    claims={}
    for label in labels:
        laws={'complete-inventory':encode(expected)==encode(candidates),
              'bound-view':w==views.get(key)}
        if label=='exact':
            laws.update(unique=n==1,original=n==1 and digest(candidates[0]['ticks'])==trial['sealed'])
        elif label=='semantic-only':
            laws.update(nonunique=n>1,one_projection=k==1,
                        observed=k==1 and digest(list(next(iter(projections))))==trial['semantic'])
        elif label=='multiple': laws.update(distinct=k>1)
        else: laws.update(empty=n==0)
        subject=dict(repository='flyingrobots/echo',pull_request='simulation',
                     target='rolling-ball',base=digest(trial),head=sid,integration='middle-v1')
        bundle=dict(schema='axio.m0.2.input/1',subject=dict(subject,id=sid),
            context=dict(evaluation_tick=2,window_start_tick=0,window_end_tick=2,
                trusted_producers={l:['closed-form'] for l in laws},trusted_grant_issuers=[]),
            policy=dict(id='middle-'+label,semantics='baseline',required=list(laws),
                        dependencies=[],exception_allowed=[]),grant=None,
            observations=[dict(subject,identity=l+'-'+sid,obligation=l,producer='closed-form',
                tick=1,attempt=1,collection='complete',outcome='success' if v else 'failure')
                for l,v in laws.items()])
        if key=='missing-observation': bundle['observations'].pop(0)
        code,r=decide(bundle)
        if code: raise RuntimeError(r)
        if r['effective_eligibility']: accepted.append(label)
        claims[label]=dict(bundle=bundle,receipt=r)
    emit(key+'-axio.json',claims)
    if len(accepted)!=int(not control): raise ValueError((key,accepted))
    return [key,n,k,accepted[0] if accepted else 'withheld']

if __name__=="__main__":
    trial=evaluator.load_json_bytes(Path('trial.json').read_bytes())
    views={f'{m:02}':[v if m>>i&1 else None for i,v in enumerate(trial['witnesses'])] for m in range(32)}
    views['impossible']=[None,None,None,None,-1]
    Path('runs').mkdir(exist_ok=True)
    # Launch separately for each subset. Never send hidden witnesses in another request.
    results={k:worker([v])[0] for k,v in views.items()}
    rows=[evaluate(k,v,results[k]) for k,v in views.items()]
    print(Counter(r[-1] for r in rows[:32]))
    for k in ['omit','duplicate','false-sample','wrong-view','missing-observation']:
        c=json.loads(json.dumps(results['00']))
        w=views['00'][:]
        views[k]=views['00']
        if k=='omit': c.pop()
        if k=='duplicate': c.append(c[0])
        if k=='false-sample': c[0]['projection'][0]+=1
        if k=='wrong-view': w[0]=0
        rows.append(evaluate(k,w,c,True))
    buf=io.StringIO()
    table=csv.writer(buf)
    table.writerow(['mask','candidates','semantic_classes','axio','witnesses'])
    for k,n,s,v in rows:
        table.writerow([k,n,s,v,' + '.join(name for name,x in zip(
            ['James','Fable','Astra','Pip','Luna'],views[k]) if x is not None) if k.isdecimal() else 'control'])
    emit('results.csv',buf.getvalue().encode())
    print(len(rows)*4,'Axio evaluations')
