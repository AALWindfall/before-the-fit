import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {manualDesk,header} from '../bench.mjs';
import {loadDesk} from '../results.mjs';
import {seal,start,assign,clone} from '../review.mjs';
import {practiceReadings,sealReturn,verifyReturn} from '../return.mjs';
import {issuePlan,checkPlan,fragment,readFragment,makeReply,receive,replyText,readPacket,parseReply,blankSheet,importSheet} from './link.mjs';
const read=f=>JSON.parse(fs.readFileSync(new URL(f+'.json',import.meta.url),'utf8'));
const desk=loadDesk(),log=read('../example/Decisions'),base=log[0],original=read('../example/Repeat-receipt');
const plan=await issuePlan(desk,log);
const sample=practiceReadings(desk,base);
const reply=await makeReply(plan,[...sample].reverse());
const fails=code=>err=>err.code===code;
const custom=async(str='A,450,20,26.93,PRIVATE')=>{
 const source=await manualDesk(new TextEncoder().encode(header+'\r\n'+str+'\r\n'));
 const draft=source.rows.reduce((d,r)=>assign(d,r.id,'use'),start(source,false,2));
 const entry=await seal(source,[],draft);
 return issuePlan(source,[entry]);
};
test('a minimal plan and a reverse-order reply reproduce the public example',async()=>{
 assert.deepEqual(plan,read('example/Plan'));
 assert.deepEqual(reply,read('example/Reply'));
 const packet=readPacket(replyText(reply));
 const rows=await receive(plan,packet);
 assert.deepEqual(rows,sample);
 const {receipt}=await sealReturn(desk,log,rows,rows.map(r=>({id:r.id,choice:'use'})),'practice');
 assert.deepEqual(receipt,original);
 assert.equal((await verifyReturn(desk,receipt)).ledger[0].result.gap,0);
});
test('same lengths and V1, different notebook, or only a different reason',async()=>{
 const a=await custom(),b=await custom('A,450,20,26.92,PRIVATE');
 assert.deepEqual(a.slots,b.slots);
 const packet=await makeReply(a,[{...a.slots[0],cycles:'20',seconds:'26.89',note:'original'}]);
 await assert.rejects(receive(b,packet),fails('otherPlan'));
 const alternate=await seal(desk,[],assign(base.draft,'A2','hold','interference'));
 const change=await issuePlan(desk,[alternate]);
 assert.deepEqual(plan.slots,change.slots);
 await assert.rejects(receive(change,reply),fails('otherPlan'));
 const later=await issuePlan(desk,[base,await seal(desk,[base],base.draft)]);
 await assert.rejects(receive(later,reply),fails('otherPlan'));
 const fake=clone(log);fake[0].result.gap=2;
 await assert.rejects(issuePlan(desk,fake));
});
test('no old notes, readings, trial names or verdicts in the plan',async()=>{
 const a=await custom('r001,450,20,26.93,PRIVATE');
 assert.deepEqual(a.slots,[{id:'R002',length:'450'}]);
 const raw=JSON.stringify(a);
 assert.doesNotMatch(raw,/PRIVATE|26\.93|r001|hold|choice|source|accepted|note/);
 assert.deepEqual(await readFragment(fragment(a)),a);
 const changed=fragment(a).replace(/.$/,m=>m==='A'?'B':'A');
 await assert.rejects(readFragment(changed));
 await assert.rejects(checkPlan({...a,note:'private'}));
 await assert.rejects(checkPlan({...a,slots:[...a.slots,...a.slots]}));
 await assert.rejects(checkPlan({...a,slots:[{...a.slots[0],id:'A1'}]}));
 await assert.rejects(checkPlan({...a,slots:[{...a.slots[0],length:'750'}]}));
 assert.doesNotMatch(await blankSheet(a),/PRIVATE|26\.93|r001|hold|choice/);
});
test('a caller may leave rows out, never duplicate, move or invent one',async()=>{
 const partial=await makeReply(plan,[sample[2],sample[0]]);
 const readings=await receive(plan,partial);
 assert.deepEqual(readings,[sample[0],sample[2]]);
 const {ledger}=await sealReturn(desk,log,readings,readings.map(r=>({id:r.id,choice:'use'})));
 assert.deepEqual(ledger[0].result.lengths.filter(x=>x.gap).map(x=>x.mm),[750]);
 await assert.rejects(makeReply(plan,[]),fails('empty'));
 await assert.rejects(makeReply(plan,[sample[0],sample[0]]),fails('duplicate'));
 for(const [field,bad,reason] of [['id','R904','unknown'],['length','850','length'],['cycles','20.5','cycles'],['seconds','0','seconds'],['note','a\nb','note']]){
  await assert.rejects(makeReply(plan,[{...sample[0],[field]:bad}]),fails(reason));
 }
 await assert.rejects(makeReply(plan,[{...sample[0],choice:'use'}]),fails('format'));
});
test('packet editing and extra fields are rejected even with a valid plan',async()=>{
 const bad=clone(reply);
 bad.readings[0].seconds='37.77';
 await assert.rejects(receive(plan,bad),fails('checksum'));
 await assert.rejects(receive(plan,{...reply,extra:true}),fails('format'));
 const row={...sample[2],note:'=SUM(1,2) <b>中文</b> 🧪'};
 const single=await makeReply(plan,[row]);
 assert.deepEqual((await parseReply(plan,replyText(single))).rows,[row]);
 assert.deepEqual((await parseReply(plan,JSON.stringify(single))).rows,[row]);
 await assert.rejects(parseReply(plan,'BTF-R1.invalid..'));
});
test('UTF-8 spreadsheet round trip keeps quoted commas and ignores unopened lines',async()=>{
 const [head,a,b,c]= (await blankSheet(plan)).trim().split('\r\n');
 const done=a.replace(',,,,',',20,26.91,"先写 ""左"", 后改右",');
 const item=await parseReply(plan,'\uFEFF'+[head,c,b,done,''].join('\r\n'));
 assert.equal(item.fromCSV,true);
 assert.deepEqual(item.rows,[{...sample[0],seconds:'26.91',note:'先写 "左", 后改右'}]);
 await assert.rejects(importSheet(plan,[head,a,done].join('\n')),fails('duplicate'));
 await assert.rejects(importSheet(plan,[head,a.replace('450','750'),done].join('\n')),fails('length'));
 await assert.rejects(importSheet(plan,[head,done.replace(plan.key,'bad')].join('\n')),fails('otherPlan'));
 await assert.rejects(importSheet(plan,[head,b.replace(',,,,',',20,,,')].join('\n')),fails('seconds'));
 await assert.rejects(importSheet(plan,[head,a,b,c].join('\n')),fails('empty'));
 await assert.rejects(importSheet(plan,[header,'R001,450,20,26.91,n'].join('\n')),fails('header'));
});
test('spreadsheet quoting and exact decimal formatting preserve the original sheet and reply',async()=>{
 const [head,a,b]=(await blankSheet(plan)).trim().split('\r\n');
 const quoted=head.split(',').map(k=>'"'+k+'"').join(',');
 const key='"BTF-'+plan.key+'"';
 const entry='"R001","00450.00","20","26.910","先记 ""左"", 后改右","1",'+key;
 const expected={...sample[0],seconds:'26.910',note:'先记 "左", 后改右'};
 const checked=await parseReply(plan,'\uFEFF'+[quoted,b,entry,'','',''].join('\r\n'));
 assert.equal(checked.fromCSV,true);
 assert.deepEqual(checked.rows,[expected]);
 assert.deepEqual(checked.packet,await makeReply(plan,[expected]));
 const fractional=await custom('T01,0450.12500,20,26.91,LOCAL');
 const csv=(await blankSheet(fractional)).replace(',,,,',',20,26.91,,');
 const {rows}=await parseReply(fractional,csv.replace(','+fractional.slots[0].length,',450.1250'));
 assert.equal(rows[0].length,fractional.slots[0].length);
 for(const length of ['450.000000000000001','450.1','450.','4.5e2','+450','450 ','４５０']){
  await assert.rejects(importSheet(plan,[head,a.replace(',450,',','+length+',')].join('\n')),fails('length'));
 }
});
test('malformed CSV is distinct from a different plan, including quoted and blank rows',async()=>{
 const [head,a,b]=(await blankSheet(plan)).trim().split('\r\n');
 const done=a.replace(',,,,',',20,26.91,"one, two",');
 for(const sep of [';','\t']){
  await assert.rejects(parseReply(plan,[head,done].join('\n').replaceAll(',',sep)),fails('header'));
 }
 await assert.rejects(parseReply(plan,'"id";length_mm\nR001;450'),fails('header'));
 for(const line of [done.replace('one, two','one\ntwo'),done.replace('one, two','one"two'),done+',',done+'\n\n'+b,done.replace('BTF-','"BTF-'),done.slice(0,done.lastIndexOf(','))]){
  await assert.rejects(parseReply(plan,[head,line].join('\n')),fails('format'));
 }
 await assert.rejects(parseReply(plan,[head,done,b.replace(',1,BTF-',',"2",BTF-')].join('\n')),fails('otherPlan'));
 await assert.rejects(parseReply(plan,[head,done,b.replace('BTF-'+plan.key,'"BTF-'+'0'.repeat(64)+'"')].join('\n')),fails('otherPlan'));
 await assert.rejects(parseReply(plan,[head,done,b.replace('R002','R004')].join('\n')),fails('unknown'));
 await assert.rejects(parseReply(plan,[head,done.replace(',20,',',２０,')].join('\n')),fails('cycles'));
 await assert.rejects(parseReply(plan,[head,done.replace('26.91','26.91 ')].join('\n')),fails('seconds'));
});
test('maximum-length plan and large multilingual reply are reversible',async()=>{
 const a=await custom(Array.from({length:250},(_,i)=>'T'+(i+1)+','+(i+9)+',10,20,LOCAL').join('\r\n'));
 assert.deepEqual(await readFragment(fragment(a)),a);
 const rows=a.slots.map(r=>({...r,cycles:'8',seconds:'9.125',note:'同'.repeat(240)}));
 const reply=await makeReply(a,rows);
 assert.deepEqual((await parseReply(a,replyText(reply))).rows,rows);
});
