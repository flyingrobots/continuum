"""Two positive policies, identical partitions. Test receipt binding and external policy selection."""
import json
from pathlib import Path
from copy import deepcopy
import evaluator
from jcs import canonicalize_bytes as canon

def load(name):
    return json.loads(Path('decisions/17-'+name+'.json').read_bytes())
l,j=load('Luna'),load('James')
assert l['report']['inventory']==j['report']['inventory']
for x in (l,j):
    a,b=x['report']['readings']
    assert a==b
    assert x['decisions']['equivalent']['receipt']['effective_eligibility']
d=l['decisions']['equivalent']
expected='optics/Luna/endpoint/v1/equivalent'
assert d['receipt']['policy_id']==expected
assert evaluator.evaluate_document(d['bundle'])==(0,d['receipt'])
swap=deepcopy(d['bundle'])
swap['policy']['id']=j['decisions']['equivalent']['receipt']['policy_id']
code,new=evaluator.evaluate_document(swap)
assert code==0 and new['effective_eligibility']
assert canon(new)!=canon(d['receipt'])
assert new==dict(d['receipt'],policy_id=swap['policy']['id'])
assert new['policy_id']!=expected
print('Identical grouping. Only policy_id differs. Original receipt replay rejected.')
print('Fresh decision remains eligible. Pinned consumer rejects wrong policy.')
