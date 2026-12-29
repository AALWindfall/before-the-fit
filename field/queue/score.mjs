import path from 'node:path';
import assert from 'node:assert/strict';
import {dataRows,getJSON,checkRuntime} from '../batch.mjs';
import {digest,at,replayOne,scope} from './source.mjs';
import {methods,ordered} from './priority.mjs';

const sum=a=>a.reduce((s,x)=>s+x,0);
const target=r=>r.label==='uncertain';
const need=a=>a.filter(target).length;
const round=x=>Math.round(x*1000)/1000;
function tieMean(rows,method,k){
 const cut=rows[k-1].scores[method];
 const above=rows.filter(r=>r.scores[method]>cut),tie=rows.filter(r=>r.scores[method]===cut);
 return need(above)+(k-above.length)*need(tie)/tie.length;
}
export function score(rows,key){
 assert.equal(rows.length,120);assert.equal(key.length,rows.length);
 const linked=rows.map((r,i)=>{
   const a=key[i];
   assert.equal(a.id,r.id);assert.equal(a.batch,'L'+String(1+Math.floor(i/12)).padStart(2,'0'));
   assert(['uncertain','clear','incident'].includes(a.label));
   return {...r,label:a.label,batch:a.batch};
 });
 const batches=Array.from({length:10},(_,i)=>linked.slice(12*i,12*i+12));
 const counts=Object.fromEntries(['uncertain','incident','clear'].map(v=>[v,linked.filter(r=>r.label===v).length]));
 const perBatch=batches.map(batch=>{
  const results=Object.fromEntries(methods.map(method=>{
   const sorted=ordered(batch,method),first=sorted.slice(0,3);
   const found=need(first),all=need(batch);
   return [method,{order:sorted.map(r=>r.id),found,missed:all-found,wronglyPrioritized:3-found,
    hitAt:[1,2,3,4,5,6,7,8,9,10,11,12].map(k=>need(sorted.slice(0,k))),
    meanAt3:tieMean(sorted,method,3)}];
  }));
  return {batch:batch[0].batch,need:need(batch),results};
 });
 const totals=Object.fromEntries(methods.map(m=>{
  const list=perBatch.map(p=>p.results[m]);
  const hitAt=list[0].hitAt.map((_,i)=>sum(list.map(r=>r.hitAt[i])));
  assert.equal(hitAt.at(-1),counts.uncertain);
  return [m,{hitAt,found:hitAt[2],missed:counts.uncertain-hitAt[2],wronglyPrioritized:30-hitAt[2],
   allFound:list.filter(x=>!x.missed).length,meanAt3:round(sum(list.map(x=>x.meanAt3)))}];
 }));
 const outcomes=perBatch.map(x=>Math.sign(x.results.stack.found-x.results.words.found));
 const rawTest=f=>{
  const selected=linked.filter(f);
  return {selected:selected.length,matched:need(selected),notFlagged:counts.uncertain-need(selected),
    unnecessary:selected.length-need(selected)};
 };
 const checks={extraOverOrder:totals.stack.found-totals.order.found,extraOverWords:totals.stack.found-totals.words.found,
  allRetained:totals.stack.hitAt[11]===counts.uncertain&&linked.length===120,
  noLowerTieMean:totals.stack.meanAt3>=totals.words.meanAt3};
 const passed=checks.extraOverOrder>=5&&checks.extraOverWords>=1&&checks.allRetained&&checks.noLowerTieMean;
 return {counts,checked:linked.length,budget:30,totals,checks,passed,
  blocksVsWords:{better:outcomes.filter(x=>x>0).length,tied:outcomes.filter(x=>x===0).length,worse:outcomes.filter(x=>x<0).length},
  invalidOrUncopied:{first:linked.filter(r=>!r.ok).map(r=>r.id),clarify:linked.filter(r=>!r.usable).map(r=>r.id)},
  raw:{first:rawTest(x=>x.flagged),clarify:rawTest(x=>x.q.flag),words:rawTest(x=>x.hints.rank>=2),
   firstThreeWayCorrect:linked.filter(x=>x.ok&&x.state===x.label).length},
  perBatch};
}
export function replay(folder=at('.')){
 const open=name=>getJSON(path.join(folder,name+'.json'));
 const lock=open('lock'),seal=open('sealed');
 assert.deepEqual(lock.scope,scope());assert.equal(digest(lock),seal.lock);
 const source=dataRows(at('inputs.json')),runs=['first','repeat'].map(open);
 const records=runs.map(r=>replayOne(source,r));
 assert.deepEqual(runs.map(digest),seal.runs);assert.deepEqual(records.map(digest),seal.answers);
 checkRuntime(runs[1],runs[0]);
 const changed=runs[0].rows.map((r,i)=>({r,b:runs[1].rows[i]})).filter(({r,b})=>
   ['id','task','request','raw','finish'].some(k=>r[k]!==b[k])).map(({r})=>[r.id,r.task]);
 // Read reference labels only after validating both complete captures.
 const key=getJSON(at('key.json'));
 const [result,repeatResult]=records.map(rows=>score(rows,key));
 const latency=runs.map(run=>Object.fromEntries(['first','clarify'].map(task=>{
   const ms=run.rows.filter(x=>x.task===task).map(x=>x.ms).sort((a,b)=>a-b);
   return [task,{n:ms.length,total:round(sum(ms)),median:round((ms[59]+ms[60])/2),p95:ms[113]}];
 })));
 const repeat={requests:runs[0].rows.length,changed,identicalRankings:digest(result.perBatch)===digest(repeatResult.perBatch),
   secondTotals:repeatResult.totals,secondPassed:repeatResult.passed};
 return {summary:{...result,repeat,latency},runs,records,source,key};
}
