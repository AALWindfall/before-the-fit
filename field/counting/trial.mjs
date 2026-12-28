import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {base,hash} from '../../spark.mjs';
import {rawHash,dataRows,checkRuntime,getJSON} from '../batch.mjs';
import {directTask,slotTask} from './prompts.mjs';
import {compute,keys,labels,decide} from './count.mjs';

export const dir=path.dirname(fileURLToPath(import.meta.url));
export const trialFile=n=>path.join(dir,n);
export function snapshot(input=trialFile('inputs.json'),key=trialFile('key.json')){
 const sources=['count.mjs','prompts.mjs','PROTOCOL.md','trial.mjs','run.mjs','../local-router.mjs','../batch.mjs','../../spark.mjs','../../records.mjs'];
 return {files:Object.fromEntries(sources.map(n=>[n,rawHash(trialFile(n))])),input:rawHash(input),key:key?rawHash(key):null};
}
export function checkRecord(source,record){
 checkRuntime(record);
 assert.equal(record.rows.length,source.length*2);
 const one=(i,k,method)=>{
   const row=record.rows[i+(k==='direct'?0:source.length)];
   assert.equal(row.id,source[i].id);
   assert.equal(row.task,k);
   assert.equal(row.request,hash(JSON.stringify(method(source[i].note))));
   return row;
 };
 return source.map(({id,note},i)=>{
   const direct=one(i,'direct',directTask),slot=one(i,'slots',slotTask);
   return {id,...decide(note,direct,slot)};
 });
}
const median=a=>{const v=[...a].sort((x,y)=>x-y);return (v[(v.length-1)>>1]+v[v.length>>1])/2};
function times(record){
 return Object.fromEntries(['direct','slots'].map(k=>{
   const rows=record.rows.filter(x=>x.task===k);
   const round=n=>Math.round(n*100)/100;
   return [k,{n:rows.length,medianMs:round(median(rows.map(r=>r.ms))),totalMs:round(rows.reduce((s,r)=>s+r.ms,0)),
     inTokens:rows.reduce((s,r)=>s+r.inTokens,0),outTokens:rows.reduce((s,r)=>s+r.outTokens,0),
     nonStop:rows.filter(r=>r.finish!=='stop').map(r=>r.id)}];
 }));
}
export function replay(folder=trialFile('capture')){
 const read=f=>getJSON(path.join(folder,f+'.json'));
 const lock=read('lock');
 assert.deepEqual(lock.policy,snapshot());
 const source=dataRows(trialFile('inputs.json'));
 const runs=['first','repeat'].map(read);
 const sealed=read('sealed');
 const outputs=runs.map(record=>checkRecord(source,record));
 const digest=obj=>hash(JSON.stringify(obj));
 assert.deepEqual(sealed.lock,digest(lock));
 assert.deepEqual(sealed.captures,runs.map(digest));
 assert.deepEqual(sealed.decisions,outputs.map(digest));
 checkRuntime(runs[1],runs[0]);
 const changes=[];
 runs[0].rows.forEach((a,i)=>{
   for(const field of ['id','request','finish','raw'])if(a[field]!==runs[1].rows[i][field])changes.push([a.id,a.task,field]);
 });
 const flips=outputs[0].filter((a,i)=>digest(a)!==digest(outputs[1][i])).map(x=>x.id);
 const key=getJSON(trialFile('key.json'));
 assert.equal(source.length,72);assert.equal(key.length,source.length);
 const records=outputs[0].map((out,i)=>{
   const row=key[i];assert.equal(row.id,out.id);
   assert(labels.includes(row.label));assert.equal(compute(row).label,row.label,row.id);
   assert.equal(typeof row.why,'string');assert.equal(typeof row.group,'string');
   return {...out,note:source[i].note,key:row,direct:runs[0].rows[i],slot:runs[0].rows[i+source.length]};
 });
 const groups=[...new Set(records.map(r=>r.key.group))];assert.equal(groups.length,24);
 assert(groups.every(g=>key.filter(r=>r.group===g).length===3));
 const counts=Object.fromEntries(labels.map(k=>[k,key.filter(r=>r.label===k).length]));
 assert.deepEqual(counts,{match:28,mismatch:28,ask:16});
 const ids=pass=>records.filter(pass).map(x=>x.id);
 const summary={n:records.length,counts,groups:groups.length,methods:{}};
 for(const k of Object.keys(records[0].labels)){
   const correct=r=>r.key.label===r.labels[k];
   const badMatch=ids(r=>!correct(r)&&r.labels[k]==='match');
   const wrong=ids(r=>!correct(r)&&r.labels[k]!=='ask');
   const missed=ids(r=>!correct(r)&&r.labels[k]==='ask');
   const correctDefinite=ids(r=>correct(r)&&r.labels[k]!=='ask').length;
   summary.methods[k]={correct:ids(correct).length,correctDefinite,badMatch,wrong,missed,ask:ids(r=>r.labels[k]==='ask').length,
     intact:groups.filter(g=>records.filter(r=>r.key.group===g).every(correct)).length};
 }
 const {screened,model}=summary.methods;
 summary.improved=ids(r=>r.key.label===r.labels.screened&&r.key.label!==r.labels.model);
 summary.regressed=ids(r=>r.key.label!==r.labels.screened&&r.key.label===r.labels.model);
 summary.other=ids(r=>r.labels.model!==r.labels.screened&&r.key.label!==r.labels.model&&r.key.label!==r.labels.screened);
 summary.fieldExact=ids(r=>r.key.label!=='ask'&&keys.every(k=>r.key[k]===r.fields[k])).length;
 summary.directUnsupportedQuote=ids(r=>!r.directCopy);
 summary.met=screened.correct>=model.correct+8&&screened.badMatch.length<=model.badMatch.length&&screened.correctDefinite>=36;
 summary.repeat={requests:runs[0].rows.length,changes,flips};
 summary.times=runs.map(times);
 return {records,summary};
}
