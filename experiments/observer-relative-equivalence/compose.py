from lab import oracle,digest,encode,evaluator,Path,sys,csv,io,worker
from numeric_domain import evaluate as decide
from projection import profiles,project,reference
from collections import Counter
import json

names=['James','Fable','Astra','Pip','Luna']
def members(m):
    return [name for i,name in enumerate(names) if m>>i&1]
def write(path,data):
    if sys.argv[1:]==['generate']: Path(path).write_bytes(data)
    elif Path(path).read_bytes()!=data: raise ValueError('Replay mismatch '+path)
trial=json.loads(Path('trial.json').read_text())
views=[[v if w>>i&1 else None for i,v in enumerate(trial['witnesses'])] for w in range(32)]
buf=io.StringIO()
out=csv.writer(buf)
out.writerow('witness_mask optics_mask testimony observers candidates groups remaining unique_actual separates_all minimal_actual minimal_all'.split())
tot=Counter()
pairs=Counter()
Path('evidence').mkdir(exist_ok=True)
for w,view in enumerate(views):
    rows=worker([view])[0]
    truth=oracle(view)
    if rows!=truth: raise ValueError(w)
    actual,=[i for i,c in enumerate(rows) if digest(c['ticks'])==trial['sealed']]
    partitions={}
    decisions=[]
    for m in range(32):
        who=members(m)
        label='+'.join(who) or 'none'
        keys=[encode([project(c,n) for n in who]) for c in rows]
        groups=[keys.index(x) for x in keys]
        # Compose the analytic single-observer relations by intersection.
        refs=[[reference(c,n) for c in truth] for n in who]
        check=[min(j for j in range(len(rows)) if all(col[j]==col[i] for col in refs))
               for i in range(len(rows))]
        partitions[m]=groups
        k=len(set(groups))
        left=groups.count(groups[actual])
        bits=[1<<i for i in range(5) if m>>i&1]
        smaller=[partitions[m^b] for b in bits]
        minimal=left==1 and all(g.count(g[actual])>1 for g in smaller)
        minall=k==len(rows) and all(len(set(g))<len(rows) for g in smaller)
        monotone=all(all(g[i]==g[root] for i,root in enumerate(groups)) for g in smaller)
        if groups!=check or not monotone: raise ValueError((w,m))
        if minimal and len(bits)==2: pairs[label]+=1
        tag='already' if len(rows)==1 else 'all' if k==len(rows) else 'actual-only' if left==1 else 'open'
        tot[tag]+=1
        out.writerow([w,m,'+'.join(members(w)) or 'none',label,len(rows),k,left,
                      int(left==1),int(k==len(rows)),int(minimal),int(minall)])
        contract=dict(mask=m,profiles=[(n,profiles[n],1) for n in who],law='ball-v1',window=[0,5])
        report=dict(w=w,inventory=digest(rows),contract=contract,classes=groups,actual=actual)
        sid=digest(report)
        rec={}
        for claim,predicate in [('identifies-actual',left==1),('separates-all',k==len(rows))]:
            laws={'inventory':rows==truth,'intersection':groups==check,'refinement':monotone,
                  'claim':predicate}
            sub=dict(repository='flyingrobots/continuum',pull_request='simulation',
                     target=label,base=digest([trial,contract]),head=sid,integration='product-v1')
            b=dict(schema='axio.m0.2.input/1',subject=dict(sub,id=sid),
                context=dict(evaluation_tick=2,window_start_tick=0,window_end_tick=2,
                  trusted_producers={l:['oracle'] for l in laws},trusted_grant_issuers=[]),
                policy=dict(id=f'product/v1/{label}/{claim}',semantics='baseline',required=list(laws),
                  dependencies=[],exception_allowed=[]),grant=None,
                observations=[dict(sub,identity=l+'-'+sid,obligation=l,producer='oracle',
                  tick=1,attempt=1,collection='complete',outcome='success' if v else 'failure')
                  for l,v in laws.items()])
            code,r=decide(b)
            if code or r['effective_eligibility']!=predicate: raise ValueError(r)
            rec[claim]=dict(bundle=b,receipt=r)
        decisions.append(dict(report=report,decisions=rec))
    write(f'evidence/{w:02}.json',encode(dict(view=view,rows=rows,cells=decisions)))
write('matrix.csv',buf.getvalue().encode())
print(tot,pairs)
