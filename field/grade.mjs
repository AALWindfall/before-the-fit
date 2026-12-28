import assert from 'node:assert/strict';
import {getJSON,recheck} from './batch.mjs';
import {timing} from '../compare.mjs';
import {timingCue} from './lens.mjs';

const labels=['clear','incident','uncertain'];
const fields=['contact','timing','count','other'];
export function grade(g,keys) {
  const {rows,decisions}=g;
  assert.equal(rows.length,keys.length);
  const key=new Map(keys.map(r=>[r.id,r]));
  assert.equal(key.size,rows.length);
  const scored=rows.map((r,i)=>{
    const a=key.get(r.id),d=decisions[i];
    assert(a&&labels.includes(a.label)&&fields.includes(a.axis));
    assert.equal(d.id,r.id);
    const truth=!!r.block||a.label!=='clear';
    const arms={
      numbers:!!r.block,keywords:!!r.block||!!r.keyword,cueOnly:!!r.block||!!timingCue(r.note),
      first:d.firstHold,second:d.v2Hold,
      secondPlusCue:d.v2Hold||!!d.cue,secondPlusLens:d.v2Hold||d.dissent,
      final:d.held
    };
    return {id:r.id,axis:a.axis,label:a.label,truth,firstClass:r.state,arms};
  });
  function summarize(items) {
    const ids=pred=>items.filter(pred).map(x=>x.id);
    const scores=Object.keys(scored[0].arms).map(method=>{
      const missed=ids(x=>x.truth&&!x.arms[method]),extra=ids(x=>!x.truth&&x.arms[method]);
      const held=items.filter(x=>x.arms[method]).length;
      return [method,{missed,extra,held,proposed:items.length-held,correct:items.length-missed.length-extra.length}];
    });
    return {n:items.length,need:items.filter(x=>x.truth).length,clear:items.filter(x=>!x.truth).length,
      exact:items.filter(x=>x.firstClass===x.label).length,methods:Object.fromEntries(scores)};
  }
  const scores=summarize(scored);
  const first=scores.methods.first,second=scores.methods.second,final=scores.methods.final;
  const gained=second.missed.filter(id=>!final.missed.includes(id));
  const cost=final.extra.filter(id=>!second.extra.includes(id));
  const delta={recoveredFromFirst:first.missed.filter(id=>!final.missed.includes(id)),
    recoveredFromSecond:gained,newHoldsVsSecond:cost,strictTarget:gained.length>=1&&cost.length===0,
    zeroMiss:final.missed.length===0};
  return {scores,delta,byAxis:Object.fromEntries(fields.map(k=>[k,summarize(scored.filter(x=>x.axis===k))])),
    unsupported:{first:rows.filter(x=>!x.shape||!x.copy).map(x=>x.id),
      extra:g.looked.flatMap(x=>x.checks.filter(c=>!c.valid).map(c=>x.id+'/'+c.axis)),
      lens:decisions.filter(d=>d.focus&&!d.focus.copy).map(d=>d.id)},
    focused:decisions.filter(d=>d.excerpt).map(d=>d.id),scored};
}
export function scoreRecorded(dir,input,key){
  const {record,g,lock,receipt}=recheck(dir,input,key);
  const summary=grade(g,getJSON(key));
  const times=Object.fromEntries(Object.entries(record).map(([k,v])=>[k,timing(v)]));
  return {lock,receipt,summary,times,record,g};
}
export function compare(a,b){
  const changes=[];
  const project=({name,id,axis,request,raw,finish})=>({name,id,axis,request,raw,finish});
  let requests=0;
  for (const kind of ['first','extra','focus']) {
    const x=a.record[kind],y=b.record[kind];
    const environment=({startedMs,...rest})=>rest;
    if(x.env&&y.env)assert.deepEqual(environment(x.env),environment(y.env));
    const key=r=>[r.name||'',r.id,r.axis||''].join('/');
    const m=new Map(x.rows.map(r=>[key(r),r])),n=new Map(y.rows.map(r=>[key(r),r]));
    for (const k of new Set([...m.keys(),...n.keys()])) {
      const l=m.get(k),r=n.get(k);
      requests++;
      if(!l||!r||JSON.stringify(project(l))!==JSON.stringify(project(r)))changes.push({kind,k,
        a:l?project(l):null,b:r?project(r):null});
    }
  }
  const decisionFlips=a.g.decisions.filter((d,i)=>d.held!==b.g.decisions[i].held).map(d=>d.id);
  return {requests,changes,decisionFlips};
}
