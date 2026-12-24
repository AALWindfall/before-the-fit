"""Independent readback of this project's generated files. Python 3.11+, standard library."""
import base64, csv, hashlib, json, math, re, sys, zipfile
from pathlib import Path
from statistics import fmean, linear_regression
from xml.etree import ElementTree as XML

if not __debug__:
    raise SystemExit("Run without -O so verification is enabled")
paired = '--pairs' in sys.argv[1:]
if paired:
    sys.argv.remove('--pairs')
here = Path(__file__).resolve().parent
out = Path(sys.argv[1]) if len(sys.argv) > 1 else here
run = Path(sys.argv[2]) if len(sys.argv) > 2 else here
name = sys.argv[3] if len(sys.argv) > 3 else ('Pairs.xlsx' if paired else 'Review.xlsx')
bookfile = out/name
if paired and name == 'Pairs.xlsx' and not bookfile.exists():
    bookfile = out/'pairs'/'Review.xlsx'
load = lambda p: json.loads(p.read_bytes())
sha = lambda b: hashlib.sha256(b).hexdigest()
canon = lambda p: p.read_text('utf-8-sig').encode('utf-8')
def near(x, y):
    if y is None:
        assert x in (None, ''), (x, y)
    else:
        assert x is not None and abs(float(x)-y) < 1e-8, (x, y)

def extract(z, index):
    root = XML.fromstring(z.read(f'xl/worksheets/sheet{index}.xml'))
    cells, formulas = {}, {}
    for c in root.findall('.//{*}sheetData/{*}row/{*}c'):
        addr = c.attrib['r']
        assert addr not in cells and c.get('t') != 'e', addr
        value = c.findtext('{*}v')
        if c.get('t') == 'inlineStr':
            raw = c.findtext('{*}is/{*}t') or ''
            value = re.sub(r'_x([0-9a-fA-F]{4})_', lambda m: chr(int(m[1], 16)), raw)
        cells[addr] = value
        if c.find('{*}f') is not None:
            formulas[addr] = c.findtext('{*}f')
    return cells, formulas

def number(s):
    return float(s) if re.fullmatch(r'[0-9]+(?:\.[0-9]+)?',s) and float(s)>0 else None

def summary(pairs, line):
    points = sorted((k/1000, fmean(v)) for k,v in pairs.items() if v)
    assert int(plan['B'+line]) == sum(map(len,pairs.values()))
    assert int(plan['C'+line]) == len(points)
    m = b = g = None
    if len(points) >= 3:
        m,b = linear_regression(*zip(*points))
        if m>0:
            g = 4*math.pi**2/m
    for column,value in zip('DEF',(m,b,g)):
        near(plan[column+line],value)
    print('OLS', line, len(points), 'lengths, g =',g)

if paired:
    lock = load(here/'challenge-lock.json')
    for filename, expected in lock['files'].items():
        assert Path(filename).name == filename
        assert sha(canon(here/filename)) == expected, filename
    record = load(here/'challenge.json')['first']
    key = load(here/'pairs-key.json')['key']
    source = here/'pairs.csv'
else:
    lock = load(run/'lock.json')
    for filename, expected in lock['locked'].items():
        assert Path(filename).name == filename
        assert sha(canon((run if filename == 'trials.csv' else here)/filename)) == expected, filename
    record = load(run/'run.json')
    key = load(here/'key.json') if lock['cohort']=='teaching-v1' else {}
    source = run/'trials.csv'
with source.open(encoding='utf-8-sig',newline='') as f:
    raw = list(csv.DictReader(f))
assert len(raw) == record['acquired'] == record['released'] == len(record['rows'])
with zipfile.ZipFile(bookfile) as book:
    assert not book.testzip()
    assert all(not part.endswith('.bin') and 'externalLinks/' not in part for part in book.namelist())
    plan, pf = extract(book,1)
    trials, tf = extract(book,2)
assert [k for k in trials if k.startswith('A') and int(k[1:])>=5] == ['A'+str(i+5) for i in range(len(raw))]
assert set(tf) == {c+str(i+5) for i in range(len(raw)) for c in 'JK'}
assert 'SLOPE(' in pf['D9'] and 'PI()' in pf['F9']
both, working = {}, {}
kind = trials['H4']
assert kind in ('Default','Proposed','Screened')
if name in ('Review.xlsx','Pairs.xlsx'):
    assert kind == 'Proposed'
if name == 'Checked.xlsx':
    assert kind == 'Default'
if kind == 'Screened':
    body = canon(out/'Review.html').split(b'<script id="payload" type="application/json">')[1].split(b'</script>')[0]
    page = json.loads(body)
    active = page['paired'] if paired else page
    holds = {x['id'] for x in active['second']['active'] if x['hold']}
hits = copies = manual = blanks = 0
for i, (row, response) in enumerate(zip(raw,record['rows'],strict=True),5):
    v = lambda c: trials.get(c+str(i))
    assert row['id'] == v('A') == response['id']
    assert row['note'] == (v('E') or '')
    for col, field in zip('BCD',('length_mm','cycles','seconds')):
        val = row[field]
        if number(val) is None:
            assert (v(col) or '')==val
        else:
            near(v(col),float(val))
        blanks += int(not val)
    length,n,s = [number(row[k]) for k in ('length_mm','cycles','seconds')]
    ok = bool(length and n and n.is_integer() and s)
    try:
        obj = json.loads(response['raw'])
    except (ValueError,TypeError):
        obj = None
    shaped = (response['finish']=='stop' and isinstance(obj,dict) and set(obj)=={'quote','state'}
              and obj['state'] in ['clear','incident','uncertain'] and isinstance(obj['quote'],str))
    quote, label = (obj['quote'],obj['state']) if shaped else ('','invalid')
    copied = bool(quote.strip() and quote in row['note'])
    copies += int(copied)
    hits += int(label == key.get(row['id']))
    assert v('F')==label and v('G')==('yes' if copied else 'no') and (v('L') or '')==quote
    proposal = 'Block' if not ok else 'Use' if copied and label=='clear' else 'Hold'
    if ok and (kind == 'Default' or (kind == 'Screened' and row['id'] in holds)):
        proposal = 'Hold'
    assert v('H')==proposal
    assert v('I') in (None,'','Use','Hold')
    assert not v('I') or ok
    manual += bool(v('I'))
    assert v('J')==(v('I') or proposal)
    if length:
        both.setdefault(length,[])
        working.setdefault(length,[])
    t2 = (s/n)**2 if ok else None
    near(v('K'), t2)
    if ok:
        both[length].append(t2)
        if v('J')=='Use':
            working[length].append(t2)
assert int(plan['F5'])==manual
summary(both,'8')
summary(working,'9')
gap=0
for i,k in enumerate(sorted(both),12):
    near(plan['A'+str(i)],k)
    near(plan['B'+str(i)],k/1000)
    for count,avg,kind in [('C','D',both),('E','F',working)]:
        near(plan[count+str(i)],len(kind[k]))
        near(plan[avg+str(i)],fmean(kind[k]) if kind[k] else None)
    missing=max(0,int(plan['B5'])-len(working[k]))
    gap+=missing
    near(plan['H'+str(i)],missing)
near(plan['H9'],gap if both else None)
if name in ('Review.xlsx','Pairs.xlsx'):
    receipt=load(out/'delivery.json')
    html=canon(out/'Review.html')
    assert sha(html)==receipt['html']
    embedded=json.loads(html.split(b'<script id="payload" type="application/json">')[1].split(b'</script>')[0])
    gate = receipt['paired'] if paired else receipt['receipt']
    if paired:
        embedded = embedded['paired']
        assert receipt['second']['summary']==load(here/'challenge-summary.json')
        assert [x['id'] for x in embedded['second']['active'] if x['hold']]==['P02','P03','P10','P22']
        assert (gate['preserved']['preserved'],len(raw))==(48,48)
    assert base64.b64decode(embedded['book'])==bookfile.read_bytes()
    assert sha(bookfile.read_bytes())==gate['sha256']
    assert gate['fault']['continue'] and not receipt['settled']['continue']
    assert gate['missing']['application']
    assert all(r['response']==s for r,s in zip(embedded['rows'],record['rows'],strict=True))
    if key:
        assert hits==embedded['stats']['score']['exact']
        assert hits==(receipt['second']['summary']['datasets']['pairs']['firstExact'] if paired else receipt['stats']['score']['exact'])
if paired and name=='Checked.xlsx' and (out/'pair-decisions.json').exists():
    demo = load(out/'pair-decisions.json')
    assert demo['book'] == load(out/'delivery.json')['paired']['sha256']
    assert demo['decisions'] == {trials['A'+str(i)]: trials['I'+str(i)].lower()
          for i in range(5,5+len(raw)) if trials.get('I'+str(i))}
    assert demo['checked']['count'] == int(plan['B9'])
    assert trials['A21']=='P17' and trials['J21']=='Hold'
print('PASS',name,'rows',len(raw),'blanks',blanks,'verbatim',copies,'labels',hits if key else 'unscored','decisions',manual,'shortfall',gap)

