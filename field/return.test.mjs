// node --test field/return.test.mjs. All readings, edits and workbooks stay in memory.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {manualDesk,header,repeatCsv,repeatRows} from './bench.mjs';
import {assign,exampleDraft,seal,sha,start,verifyLedger} from './review.mjs';
import {loadDesk} from './results.mjs';
import {canPractice,practiceReadings,previewReturn,returnPlan,sealReturn,verifyReturn} from './return.mjs';

const demo=loadDesk();
const first=await seal(demo,[],exampleDraft(demo));
const practice=practiceReadings(demo,first);
const choose=(rows,choice='use')=>rows.map(({id})=>({id,choice}));
const fills=choose(practice);
const result=await sealReturn(demo,[first],practice,fills,'practice');
const receipt=result.receipt;
const copy=x=>JSON.parse(JSON.stringify(x));
const edited=(x,fn)=>{const y=copy(x);fn(y);return y};
const save=(rows,decisions=choose(rows))=>sealReturn(demo,[first],rows,decisions);
const code=expected=>error=>error.code===expected;
const localCsv=[header,'r001,100,10,6.40,"=2+2, ""private"" <&>"','N02,250,10,10.01,private note',
  'N03,500,10,14.19,private note','N04,250,,10.02,private note',''].join('\r\n');
const personal=await manualDesk(Buffer.from(localCsv));
const original=await seal(personal,[],['r001','N02','N03'].reduce((d,id)=>assign(d,id,'use'),start(personal,false,2)));
const localRows=returnPlan(personal,original).map((r,i)=>({...r,cycles:'10',seconds:['6.39','10.03','14.18'][i],
  note:['=SUM(1,2) <&> "_x000A_"','+1,2','@abc'][i]}));
const privateResult=await sealReturn(personal,[original],localRows,choose(localRows));

test('both published locations carry the same replayable sample',async()=>{
  const pair=file=>readFileSync(new URL('./example/'+file,import.meta.url));
  for(const name of ['Repeat-receipt.json','After-repeats.xlsx']){
    assert.deepEqual(pair(name),readFileSync(new URL('../docs/'+name,import.meta.url)));
  }
  const saved=JSON.parse(pair('Repeat-receipt.json').toString('utf8'));
  assert.deepEqual(saved,receipt);
  assert.deepEqual(saved.history,JSON.parse(pair('Decisions.json').toString('utf8')));
  assert.deepEqual((await verifyReturn(demo,saved)).ledger,result.ledger);
});

test('the exercise follows the original blank sheet and keeps the parent separate',async()=>{
  assert.equal(canPractice(demo,first),true);
  assert.deepEqual(practice.map(r=>[r.id,r.length]),[['R001','450'],['R002','750'],['R003','850']]);
  assert.ok(practice.every(x=>x.note.includes('Simulated')));
  assert.equal(repeatCsv(repeatRows(demo,first.result)).split('\r\n').slice(1,-1).join('|'),
    'R001,450,,,|R002,750,,,|R003,850,,,');
  const preview=await previewReturn(demo,[first],practice,'practice');
  assert.equal(preview.ledger,undefined);
  assert.equal(preview.result,undefined);
  const {data,ledger}=await verifyReturn(demo,copy(receipt));
  assert.deepEqual(await verifyLedger(demo,receipt.history),[first]);
  assert.deepEqual(await verifyLedger(data,ledger),ledger);
  assert.deepEqual(ledger[0].draft.items.slice(0,30),first.draft.items);
  assert.equal(data.returned.mode,'practice');
  assert.equal(data.returned.seal,first.seal);
  assert.equal(ledger[0].parent,null);
  assert.notEqual(data.source,demo.source);
  assert.equal(ledger[0].result.g,9.8245121127);
  assert.deepEqual([ledger[0].result.accepted,ledger[0].result.gap,ledger[0].result.examples],[18,0,26]);
  assert.ok(ledger[0].result.lengths.every(b=>b.use.length===3));
  assert.deepEqual([first.result.accepted,first.result.gap,demo.rows.length],[15,3,30]);
  assert.deepEqual(data.rows.slice(0,30),copy(demo.rows));
  assert.ok(data.rows.slice(30).every(r=>r.state==='manual'&&!r.response&&!r.alt&&!r.quote&&!r.propose));
});

test('no automatic decision, no omitted or held repeat enters the fit',async()=>{
  for(const choices of [[],fills.slice(0,2),[...fills].reverse(),edited(fills,v=>v[2].choice='open'),
    edited(fills,v=>v[1].choice='block'),edited(fills,v=>v[0].id='B3')]){
    await assert.rejects(save(practice,choices),code('decision'));
  }
  const rows=[practice[0],practice[2]];
  const partial=await save(rows,[fills[0],{id:'R003',choice:'hold'}]);
  const out=partial.ledger[0].result;
  assert.deepEqual([out.accepted,out.gap],[16,2]);
  assert.deepEqual(out.lengths.filter(b=>b.gap).map(b=>b.mm),[750,850]);
  assert.ok(out.lengths.at(-1).hold.includes('R003'));
  assert.equal(partial.data.rows.length,32);
  assert.ok(!partial.data.rows.some(r=>r.id==='R002'));
  const held=await save(practice,choose(practice,'hold'));
  assert.equal(held.ledger[0].result.g,first.result.g);
  assert.equal(held.ledger[0].result.gap,3);
});

test('manual sources preserve literal values, original IDs, missing data and byte identity',async()=>{
  assert.equal(canPractice(personal,original),false);
  assert.throws(()=>practiceReadings(personal,original),code('practice'));
  await assert.rejects(sealReturn(personal,[original],localRows,choose(localRows),'practice'),code('practice'));
  assert.deepEqual(localRows.map(r=>r.id),['R002','R003','R004']);
  const {data,receipt:saved}=privateResult;
  assert.equal(data.returned.mode,'manual');
  assert.equal(data.returned.csv,await sha(Buffer.from(localCsv)));
  assert.deepEqual(data.rows.slice(0,4),personal.rows);
  assert.deepEqual(saved.ledger[0].draft.items[3],original.draft.items[3]);
  assert.equal(saved.ledger[0].draft.items[3].choice,'block');
  assert.equal(data.rows[4].note,localRows[0].note);
  assert.ok(!JSON.stringify(saved).includes('private'));
  assert.deepEqual(await verifyReturn(personal,copy(saved)),privateResult);
  const differentBytes=await manualDesk(Buffer.from('\uFEFF'+localCsv));
  assert.deepEqual(differentBytes.rows,personal.rows);
  await assert.rejects(verifyReturn(differentBytes,saved),code('source'));
  await assert.rejects(verifyReturn(demo,saved),code('source'));
  await assert.rejects(verifyReturn(edited(personal,d=>d.rows[0].note='changed'),saved),code('source'));
});

test('only the exact teaching plan can load simulated readings',async()=>{
  const another=await seal(demo,[],exampleDraft(demo,'use','use'));
  assert.equal(canPractice(demo,another),false);
  assert.throws(()=>practiceReadings(demo,another),code('practice'));
  await assert.rejects(previewReturn(demo,[first],edited(practice,r=>r[0].seconds='26.94'),'practice'),code('practice'));
  const typed=await save(practice);
  assert.equal(typed.data.csv,result.data.csv);
  assert.notEqual(typed.data.source,result.data.source);
  await assert.rejects(verifyReturn(demo,edited(receipt,x=>x.parent.mode='manual')));
});

test('rejects stale, reordered, incomplete and invalid returns before fitting',async()=>{
  await assert.rejects(save([]),code('empty'));
  for(const change of [
    a=>a.reverse(),a=>a[1]=a[0],a=>a[0].length='450.0',a=>a[1].id='A1',
    a=>a[0].note=null,a=>a[0].state='clear',a=>a[0].cycles=20
  ])await assert.rejects(previewReturn(demo,[first],edited(practice,change)),code('plan'));
  const bad=['0','-1','1,1','1e2',' ','.5','1.','Infinity','NaN','3\n3','=1+1','1234567890123456','1'.repeat(21),''];
  for(const k of ['cycles','seconds'])for(const v of bad){
    await assert.rejects(previewReturn(demo,[first],edited(practice,r=>r[1][k]=v)),code(k));
  }
  await assert.rejects(previewReturn(demo,[first],edited(practice,r=>r[0].cycles='10.5')),code('cycles'));
  for(const note of ['X'.repeat(241),'a\rb','a\nb','a\tb','\ud800','a\0','\uffff']){
    await assert.rejects(previewReturn(demo,[first],edited(practice,r=>r[0].note=note)),code('note'));
  }
});

test('a changed parent, data, child, mode, stamp or cached result stops restoration',async()=>{
  for(const change of [x=>x.schema='new',x=>x.extra=true,x=>x.parent.revision=3,x=>x.parent.seal='0'.repeat(64),
    x=>x.parent.source='0'.repeat(64),x=>x.parent.csv='0'.repeat(64),x=>x.history[0].result.g=42,
    x=>x.history[0].draft.items[0].choice='hold',x=>x.readings[2].seconds='36.99',x=>x.readings[1].note='changed',
    x=>x.combinedCsv='0'.repeat(64),x=>x.ledger[0].result.gap=1,x=>x.ledger[0].result.accepted=19,
    x=>x.ledger[0].draft.items[32].choice='hold',x=>x.ledger[0].seal='x',x=>x.ledger.push(x.ledger[0])]){
    await assert.rejects(verifyReturn(demo,edited(receipt,change)));
  }
  for(const draft of [
    assign(result.ledger[0].draft,'F3','use'),
    {...result.ledger[0].draft,target:4},
    assign(result.ledger[0].draft,'R001','open')
  ]){
    const changed=copy(receipt);
    changed.ledger=[await seal(result.data,[],draft)];
    await verifyLedger(result.data,changed.ledger);
    await assert.rejects(verifyReturn(demo,changed));
  }
  assert.deepEqual((await verifyReturn(demo,receipt)).receipt,receipt);
});

test('an older version and an identical later revision produce distinct anchors',async()=>{
  const second=await seal(demo,[first],first.draft);
  const updated=await sealReturn(demo,[first,second],practice,fills,'practice');
  assert.equal(updated.receipt.parent.revision,2);
  assert.equal(updated.receipt.parent.seal,second.seal);
  assert.notEqual(updated.data.source,result.data.source);
  assert.equal(updated.data.csv,result.data.csv);
  assert.equal(updated.ledger[0].result.g,result.ledger[0].result.g);
  await verifyReturn(demo,copy(updated.receipt));
  await assert.rejects(verifyReturn(demo,edited(updated.receipt,x=>x.history.shift())));
  await assert.rejects(verifyReturn(demo,edited(updated.receipt,x=>x.ledger=receipt.ledger)));
});

test('tiny length literals, unresolved fits and the 500-row boundary',async()=>{
  const make=async n=>{
    const rows=Array.from({length:n},(_,i)=>'S'+i+',0.00000012,2,2,');
    const data=await manualDesk(Buffer.from([header,...rows,''].join('\n')));
    const prior=await seal(data,[],assign(start(data,false,2),'S0','use'));
    return {data,prior};
  };
  const {data,prior}=await make(499);
  const rows=returnPlan(data,prior);
  assert.equal(rows[0].length,'0.00000012');
  const added=await sealReturn(data,[prior],[{...rows[0],seconds:'2.01',cycles:'2'}],choose(rows));
  assert.equal(added.data.rows.length,500);
  assert.equal(added.ledger[0].result.g,null);
  assert.equal(added.ledger[0].result.open,498);
  const full=await make(500);
  assert.throws(()=>returnPlan(full.data,full.prior),code('capacity'));
});

let writer,codec;
try{
  writer=await import('./booklet.mjs');
  codec=await import('fflate');
}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND'||!e.message.includes('fflate'))throw e}
test('workbook reopens byte for byte, keeps literal text, and makes no model claim on repeats',{skip:!writer},async()=>{
  const layout=JSON.parse(readFileSync(new URL('../layout.json',import.meta.url),'utf8'));
  for(const [source,child] of [[demo,result],[personal,privateResult]]){
    const {data,ledger}=child;
    const bytes=await writer.encodeReceiptBook(layout,data,ledger,null);
    if(source===demo)assert.deepEqual(Buffer.from(bytes),readFileSync(new URL('./example/After-repeats.xlsx',import.meta.url)));
    const restored=await verifyReturn(source,copy(child.receipt));
    assert.deepEqual(bytes,await writer.encodeReceiptBook(layout,restored.data,restored.ledger,null));
    const ok=await writer.checkReceiptBook(bytes,layout,data,ledger,null);
    assert.equal(ok.rows,data.rows.length);
    const parts=codec.unzipSync(bytes);
    const sheet=n=>codec.strFromU8(parts['xl/worksheets/sheet'+n+'.xml']);
    assert.ok(!parts['xl/worksheets/sheet5.xml']);
    assert.ok(sheet(2).includes(data.returned.seal.slice(0,12)));
    assert.ok(sheet(2).includes('No new Spark calls.'));
    assert.ok(sheet(4).includes(data.source));
    const childRow=source.rows.length+2;
    const log=sheet(3).match(new RegExp('<row r="'+childRow+'"[^>]*>(.*?)</row>'))[1];
    assert.ok(log.includes('>manual<'));
    assert.match(log,new RegExp('<c r="H'+childRow+'" s="\\d+"/>'));
    assert.match(log,new RegExp('<c r="I'+childRow+'" s="\\d+"/>'));
    if(source===personal){
      assert.match(sheet(2),/<c r="E9" [^>]*t="inlineStr"><is><t [^>]+>=SUM\(1,2\) &lt;&amp;&gt; "_x005F_x000A_"/);
      assert.ok(!sheet(2).includes('<f>SUM(1,2)'));
    }else assert.ok(sheet(2).includes('Simulated repeat'));
    const name='xl/worksheets/sheet2.xml';
    parts[name]=codec.strToU8(sheet(2).replace('No new Spark calls.','edited'));
    await assert.rejects(writer.checkReceiptBook(writer.compressBook(parts),layout,data,ledger,null),/sheet2/);
  }
});
