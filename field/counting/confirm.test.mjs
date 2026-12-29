import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {choices,emptyPractice,practiceRecord,replayPractice} from './confirm.mjs';
import {keys,compute} from './count.mjs';

const notes=JSON.parse(readFileSync(new URL('./inputs.json',import.meta.url),'utf8'));
const row=(id,fields={start:null,stride:null,stop:null,written:null},model='ask')=>({...notes.find(r=>r.id===id),fields,labels:{model}});
const pick=(r,k,text,value)=>({
 ...choices(r.note,k).find(c=>c.source.context===text),value
});
const roundTrip=record=>replayPractice(JSON.parse(JSON.stringify(record)));

test('C029 separates two mentions of 32 and allows a mistaken reading to be inspected',()=>{
 const r=row('C029',{start:0,stride:2,stop:32,written:16});
 const a={
  start:pick(r,'start','过中线开表叫0',0),
  stride:pick(r,'stride','两边过线都叫数',2),
  stop:pick(r,'stop','到32停',32),
  written:pick(r,'written','最后交的N还是32',32)
 };
 const report=practiceRecord(r,a);
 assert.equal(report.answers.stop.source.from,35);
 assert.equal(report.answers.written.source.from,7);
 assert.deepEqual(roundTrip(report),{cycles:16,label:'mismatch'});
 assert.deepEqual(compute(report.spark.fields),{cycles:16,label:'match'});
 a.written=a.stop;
 assert.throws(()=>practiceRecord(r,a),/distinct/);
 a.written=pick(r,'written','16写在草稿上',16);
 assert.deepEqual(roundTrip(practiceRecord(r,a)),{cycles:16,label:'match'});
 assert.equal(report.answers.written.value,32);
 assert.equal(r.fields.written,16);
});

test('C006 keeps Spark’s original verdict even when the math disagrees',()=>{
 const r=row('C006',{start:1,stride:2,stop:31,written:15},'mismatch');
 const a={
  start:pick(r,'start','首过线开表算1',1),
  stride:pick(r,'stride','往返都点',2),
  stop:pick(r,'stop','报31收',31),
  written:pick(r,'written','周期数填15',15)
 };
 const report=practiceRecord(r,a);
 assert.equal(report.spark.verdict,'mismatch');
 assert.deepEqual(roundTrip(report),{cycles:15,label:'match'});
 a.stop.value=30;
 assert.throws(()=>practiceRecord(r,a),/Invalid value/);
 a.stop=pick(r,'stop','报31收',31);
 a.written.value=null;
 assert.deepEqual(roundTrip(practiceRecord(r,a)),{cycles:15,label:'ask'});
 a.start.source=null;
 assert.throws(()=>practiceRecord(r,a),/invalid source/);
});

test('ambiguous words can stay cited and unknown, including contradictory directions',()=>{
 const r=row('C026');
 const possible=choices(r.note,'stop').filter(c=>c.source.context.includes('想不起来'));
 assert.deepEqual(possible.map(c=>c.value),[30,31]);
 const a=emptyPractice();
 a.start=pick(r,'start','第一次过线按表报一',1);
 a.stride=pick(r,'stride','第3组这次只数同向过线',1);
 a.written=pick(r,'written','填的30周',30);
 for(const [i,c] of possible.entries()){
  a.stop=c;
  assert.equal(roundTrip(practiceRecord(r,a)).cycles,29+i);
 }
 a.stop={...possible[0],value:null};
 assert.deepEqual(roundTrip(practiceRecord(r,a)),{cycles:null,label:'ask'});
 const conflict=row('C030');
 const b=emptyPractice();
 b.stride=pick(conflict,'stride','没对上',null);
 const record=practiceRecord(conflict,b);
 assert.equal(record.answers.stride.source.quote,'没对上');
 assert.deepEqual(roundTrip(record),{cycles:null,label:'ask'});
});

test('emoji are one code point, distinguish repeated words in one clause, reject corrupt citations',()=>{
 const r={...row('C006'),note:'🙂第1次，报３２🚪写三十二又写三十二。'};
 const list=choices(r.note,'stop');
 assert.deepEqual(list.map(({source:s})=>[s.from,s.to]),[[2,3],[6,8],[10,13],[15,18]]);
 assert.deepEqual(list.map(c=>c.value),[1,32,32,32]);
 const a=emptyPractice();
 a.stop=list[1];a.written=list[3];
 const report=practiceRecord(r,a);
 assert.deepEqual(roundTrip(report),{cycles:null,label:'ask'});
 for(const delta of [{from:10},{to:17},{quote:'32'},{context:'三十二'},{contextFrom:4}]){
  const changed=structuredClone(report);
  Object.assign(changed.answers.written.source,delta);
  assert.throws(()=>roundTrip(changed),/invalid source/);
 }
 report.result.label='match';
 assert.throws(()=>roundTrip(report),/disagrees/);
});

test('a half cycle is retained, start and direction stay in the exercise domain',()=>{
 const r=row('C068');
 const a={
  start:pick(r,'start','开表向左过线我喊的1',1),
  stride:pick(r,'stride','来去都接着数',2),
  stop:pick(r,'stop','报16停',16),
  written:pick(r,'written','N填15',15)
 };
 assert.deepEqual(roundTrip(practiceRecord(r,a)),{cycles:7.5,label:'mismatch'});
 for(const key of ['start','stride']){
  const invalid=structuredClone(a);
  invalid[key].value=3;
  assert.throws(()=>practiceRecord(r,invalid),/Invalid value/);
 }
});

test('all 72 notes have exact, replayable source options and start unresolved',()=>{
 assert.equal(notes.length,72);
 for(const {id,note} of notes){
  const r=row(id);
  assert.deepEqual(roundTrip(practiceRecord(r,emptyPractice())),{cycles:null,label:'ask'});
  for(const k of keys)for(const c of choices(note,k)){
   const {from,to,quote}=c.source;
   assert.equal([...note].slice(from,to).join(''),quote);
   const a=emptyPractice();
   a[k]=c;
   assert.equal(roundTrip(practiceRecord(r,a)).label,'ask');
  }
 }
});
