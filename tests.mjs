// Run with node --test tests.mjs. No network, native binary, or model required.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {unzipSync,zipSync,strFromU8,strToU8} from 'fflate';
import {readNotes,checkChain,readText,digest} from './records.mjs';
import {base,requestBody} from './spark.mjs';
import {audit,assess,fit,score} from './audit.mjs';
import {checkBook,encodeBook} from './book.mjs';
const load=f=>JSON.parse(readText(path.join(base,f)));
const input=f=>readNotes(readText(path.join(base,f)));
const a=audit(),p=a.rows;
const fake=(raw,finish='stop')=>assess(p[0],{raw,finish});
test('only a single note enters the user message',()=>{
 const payload=requestBody(p[0].note);
 assert.deepEqual(payload.messages.filter(m=>m.role==='user'),[{role:'user',content:JSON.stringify({note:p[0].note})}]);
 assert.equal(payload.temperature,0);
 assert.equal(payload.messages.length,2);
});
test('CSV handles literals, rejects shifted records and duplicate IDs',()=>{
 const csv='id,length_mm,cycles,seconds,note\n';
 const line='Test_A,423.5,20,26.500,"normal, ""yes"""';
 assert.equal(readNotes(csv+line)[0].note,'normal, "yes"');
 for(const bad of [line+'\n'+line.toLowerCase(),line+',x',line.slice(0,-1),line+'\n\n'])assert.throws(()=>readNotes(csv+bad));
});
test('bad completion, wrong shape, invented quote and blank quote stay out',()=>{
 for(const text of ['','[]','{"state":"clear","quote":" "}','{"state":"clear","quote":"not in the note"}','{"quote":"摆球","state":"clear","extra":true}'])assert.equal(fake(text).propose,false);
 assert.equal(fake(p[0].response.raw,'length').propose,false);
 assert.equal(fake(p[0].response.raw).propose,true);
});
test('same valid numbers and opposite current incidents',()=>{
 assert.equal(p[0].t2,p[1].t2);
 assert.deepEqual(p.slice(0,2).map(r=>r.propose),[true,false]);
 assert.equal(a.stats.score.exact,29);
 assert.deepEqual(a.stats.score.spark.falseHold,['B3']);
 assert.equal(a.stats.score.keyword.falseHold.length,9);
 assert.equal(a.stats.score.numeric.falsePass.length,13);
});
test('an override cannot fill numeric blanks or non-integral counts',()=>{
 const blocked=p.filter(r=>r.block);
 assert.deepEqual(blocked.map(r=>r.id),['B4','E2']);
 assert.equal(fit(blocked,()=>true).count,0);
 for(const change of [{cycles:'2.1'},{cycles:'20?'},{length:'-1'},{seconds:'0'},{seconds:'1e2'}]){
  const r=assess({...p[0],...change},p[0].response);
  assert.ok(r.block);assert.equal(r.t2,null);assert.equal(fit([r],()=>true).count,0);
 }
});
test('fewer than three lengths or a non-positive slope cannot produce g',()=>{
 assert.equal(fit(p.slice(0,10),()=>true).g,null);
 assert.equal(fit(p.map(r=>({...r,t2:1000-r.mm})),()=>true).g,null);
});
test('each length has equal weight. B3 changes one repeat and keeps the source intact',()=>{
 const b=fit(p,r=>r.propose||r.id==='B3');
 const gap=f=>f.groups.reduce((s,r)=>s+Math.max(0,3-r.n),0);
 assert.equal(gap(a.proposed),4);assert.equal(gap(b),3);
 assert.ok(Math.abs(b.g-9.828014117347431)<1e-10);
 assert.equal(p.find(r=>r.id==='B3').state,'incident');
 const dup=fit([...p,...p.filter(r=>r.mm===350)],()=>true);
 assert.ok(Math.abs(dup.g-a.all.g)<1e-10);
});
test('second independent capture has the same 30 raw outputs',()=>{
 const run=load('repeat-run.json');
 checkChain(input('trials.csv'),run);
 assert.deepEqual(load('repeat-lock.json').locked,load('lock.json').locked);
 assert.deepEqual(run.rows.map(r=>r.raw),p.map(r=>r.response.raw));
});
test('keep the harder follow-up separate, including an exact but misleading quote',()=>{
 const source=input('edge.csv'),run=load('edge-run.json'),pre=load('edge-pre.json');
 for(const [f,k] of [['edge.csv','input'],['edge-key.json','key'],['audit.mjs','scorer']])assert.equal(digest(path.join(base,f)),pre[k]);
 checkChain(source,run);
 const hard=source.map((r,i)=>assess(r,run.rows[i]));
 const s=score(hard,load('edge-key.json'));
 assert.equal(s.exact,10);
 assert.deepEqual(s.spark.falsePass,['S10']);
 assert.equal(hard[9].copy,true);assert.equal(hard[10].copy,false);
 assert.equal(hard[10].propose,false);
});
test('changed payload or reordered row cannot silently reuse the record',()=>{
 const run=load('run.json');
 assert.throws(()=>checkChain([...p].reverse(),run));
 assert.throws(()=>checkChain([{...p[0],note:'different'},...p.slice(1)],run));
});
test('a different reading with exactly the same row count is detected on disk',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pendulum-'));
 const file=path.join(dir,'test.xlsx');
 t.after(()=>{if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(dir)});
 const z=unzipSync(encodeBook(a)),name='xl/worksheets/sheet2.xml';
 z[name]=strToU8(strFromU8(z[name]).replace('<v>23.74</v>','<v>23.75</v>'));
 fs.writeFileSync(file,zipSync(z));assert.throws(()=>checkBook(file,a),/D5/);
});
test('text which resembles a formula or a tag is exported only as text',()=>{
 const row={...p[0],note:'=1+1 </script> & <b>'};
 const z=unzipSync(encodeBook({...a,rows:[row,...p.slice(1)]}));
 const xml=strFromU8(z['xl/worksheets/sheet2.xml']);
 assert.ok(xml.includes('=1+1 &lt;/script&gt; &amp; &lt;b&gt;'));
 assert.ok(!xml.includes('<f>=1+1'));
});

