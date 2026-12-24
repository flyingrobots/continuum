"""Compare one frozen inventory under five projections; no witness feedback."""
from lab import oracle,digest,encode,evaluator,Path,sys,csv,io
from numeric_domain import evaluate as decide
from projection import profiles,project,reference
from collections import Counter
from copy import deepcopy

def write(file,data):
    p=Path('decisions')/file
    if sys.argv[1:]==['generate']: p.write_bytes(data)
    elif p.read_bytes()!=data: raise ValueError('replay '+file)

def check(key,mask,name,rows,readings,contract,allowed=True,missing=False):
    # Independent analytic enumeration. Only the trusted adapter sees all rows.
    view=[x if mask&(1<<i) else None for i,x in enumerate(trial['witnesses'])]
    expected=oracle(view)
    targets=[reference(c,name) for c in expected]
    classes=len(set(map(encode,readings)))
    report=dict(mask=mask,contract=contract,inventory=digest(rows),readings=readings,
                authorized=allowed)
    sid=digest(report)
    approved=[]
    decisions={}
    for verdict in ['equivalent','distinguishable']:
        laws={'authorized':allowed,'profile':contract==contracts[name],
              'complete':bool(expected) and rows==expected,'readings':readings==targets,
              'partition':classes==1 if verdict=='equivalent' else classes>1}
        sub=dict(repository='flyingrobots/continuum',pull_request='synthetic',
                 target=profiles[name],base=digest(contracts[name]),head=sid,integration='optics-1')
        b=dict(schema='axio.m0.2.input/1',subject=dict(sub,id=sid),
          context=dict(evaluation_tick=2,window_start_tick=0,window_end_tick=2,
             trusted_producers={l:['analytic'] for l in laws},trusted_grant_issuers=[]),
          policy=dict(id=f'optics/{name}/{profiles[name]}/v1/{verdict}',semantics='baseline',required=list(laws),
                      dependencies=[],exception_allowed=[]),grant=None,
          observations=[dict(sub,identity=l+'-'+sid,obligation=l,producer='analytic',
             tick=1,attempt=1,collection='complete',outcome='success' if v else 'failure')
             for l,v in laws.items()])
        if missing: b['observations'].pop(0)
        code,r=decide(b)
        if code: raise ValueError(r)
        if r['effective_eligibility']: approved.append(verdict)
        decisions[verdict]=dict(bundle=b,receipt=r)
    if len(approved)!=int(key[0].isdigit()): raise ValueError((key,approved))
    write(key+'.json',encode(dict(report=report,decisions=decisions)))
    return [mask,name,len(rows),classes,approved[0] if approved else 'withheld',digest(rows)]

trial=evaluator.load_json_bytes(Path('trial.json').read_bytes())
contracts={n:dict(observer=n,projection=p,version=1,basis='ball-A/0',law='constant-a',
                  window=[0,5],budget=10,scope='synthetic-authorized',comparison='canonical')
           for n,p in profiles.items()}
Path('decisions').mkdir(exist_ok=True)
summary=[]
for m in range(32):
    rows=evaluator.load_json_bytes(Path(f'runs/{m:02}-evidence.json').read_bytes())['candidates']
    for n in profiles:
        summary.append(check(f'{m:02}-{n}',m,n,rows,[project(c,n) for c in rows],contracts[n]))
    if m==16: six=rows
for key in ['profile-swap','drop-history','invent-reading','denied','missing-law','hide-distinction']:
    rows=six[:-1] if key=='drop-history' else six
    n='James' if key=='hide-distinction' else 'Luna'
    readings=[project(c,n) for c in rows]
    if key=='invent-reading': readings[-1]+=1
    if key=='hide-distinction': readings=[readings[0]]*len(rows)
    if key=='denied': readings=[]
    check(key,16,n,rows,readings,contracts['Pip' if key=='profile-swap' else n],
          key!='denied',key=='missing-law')
pair=evaluator.load_json_bytes(Path('runs/17-evidence.json').read_bytes())['candidates']
check('same-partition-swap',17,'Luna',pair,[project(c,'Luna') for c in pair],contracts['James'])
buf=io.StringIO()
writer=csv.writer(buf)
writer.writerow(['mask','observer','histories','classes','verdict','inventory'])
writer.writerows(summary)
write('results.csv',buf.getvalue().encode())
for n in profiles: print(n,Counter(r[4] for r in summary if r[1]==n))
for m in [0,16,17,25]: print(m,[r[3] for r in summary if r[0]==m])
