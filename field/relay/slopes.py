"""Independent exact-arithmetic check of all 195 decision pairs in controls.json."""
from pathlib import Path
import csv,json,math,collections,itertools
from fractions import Fraction
p=Path(__file__).resolve().parent
project=p.parents[1]
data=list(csv.DictReader((project/'trials.csv').read_text('utf-8-sig').splitlines()))
snap,=json.loads((project/'field/example/Decisions.json').read_bytes())
rows={r['id']:r for r in data}
N=snap['draft']['target']
kept=[r['id'] for r in snap['draft']['items'] if r['choice']=='use']
held=[r['id'] for r in snap['draft']['items'] if r['choice']=='hold']
assert len(data)==30 and len(kept)==15 and len(held)==13 and N==3
def calc(ids):
    seq=collections.defaultdict(list)
    for k in ids:
        r=rows[k]
        seq[int(r['length_mm'])].append((Fraction(r['seconds'])/Fraction(r['cycles']))**2)
    xs=sorted(seq)
    assert len(xs)==6
    plan=tuple(x for x in xs for _ in range(max(0,N-len(seq[x]))))
    ys=[sum(seq[x])/len(seq[x]) for x in xs]
    mx=Fraction(sum(xs),len(xs));my=sum(ys)/len(ys)
    slope=sum((x-mx)*(y-my) for x,y in zip(xs,ys))/sum((x-mx)**2 for x in xs)*1000
    return {'meanT2':ys,'plan':plan,'slope':slope,'gravity':round(math.tau**2/float(slope),10)}
original=calc(kept)
assert original['gravity']==snap['result']['g'] and original['plan']==(450,750,850)
levels=['different_count','same_count_changed_plan','same_plan_changed_g','same_plan_same_g']
groups={k:[] for k in levels}
for before,after in itertools.product(kept,held):
    c=calc((set(kept)-{before})|{after})
    level=levels[0] if len(c['plan'])!=len(original['plan']) else levels[1] if c['plan']!=original['plan'] else levels[2] if c['slope']!=original['slope'] else levels[3]
    groups[level].append([before,after])
x=calc((set(kept)-{'A1'})|{'A2'})
assert x==original
report=json.loads((p/'example/controls.json').read_bytes())
labels=dict(zip(levels,['count','lengths','fit','same']))
expected={(k,h):labels[level] for level,group in groups.items() for k,h in group}
assert len(report['cases'])==len(expected)==195
assert [len(groups[g]) for g in levels]==[72,91,31,1]
for row in report['cases']:
    off,on=row['kept'],row['held']
    assert expected.pop((off,on))==row['group']
    case=calc((set(kept)-{off})|{on})
    assert list(case['plan'])==[int(n) for n in row['repeatMm']]
    assert abs(case['gravity']-row['g'])<1e-9
assert not expected and groups[levels[-1]]==[['A1','A2']]
print('PASS | 195 exact rational slopes and repeat schedules. A1/A2 keep all six exact means.')
