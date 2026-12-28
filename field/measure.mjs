// All counts are recomputed from the raw text on replay.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {briefs,task,inspectRequest,answerFromTrace} from './briefs.mjs';
import {parseExport,groupFiles,ANCHOR,DAMPED,SHORT,observe} from './trace.mjs';
import {here,getJSON,inputsAt,rawHash,checkRuntime} from './batch.mjs';
import {hash} from '../spark.mjs';

const file=f=>path.join(here,'camera',f);
export function archive() {
  const {files}=getJSON(file('manifest.json'));
  const audit=getJSON(file('audit.json'));
  const raw={},series={};
  for (const [name,info] of Object.entries(files)){
    assert.equal(name,path.basename(name));
    const bytes=fs.readFileSync(file('raw/'+name));
    assert.equal(bytes.length,info.bytes);
    assert.equal(hash(bytes),info.sha256);
    raw[name]=new TextDecoder('utf8',{fatal:true}).decode(bytes);
    series[name]=parseExport(raw[name]);
  }
  const groups=groupFiles(series);
  const rows=Object.values(series).reduce((s,r)=>s+r.length,0);
  const distinct=groups.reduce((n,[name])=>n+series[name].length,0);
  assert.deepEqual([Object.keys(raw).length,groups.length,rows,distinct],[19,16,37349,35312]);
  assert.deepEqual(groups.filter(g=>g.length>1).map(g=>g.sort()).sort(),audit.equal_export_groups);
  const same=(a,b)=>assert(Math.abs(a-b)<1e-8,JSON.stringify({a,b}));
  for(const [name,facts] of Object.entries(audit.traces)){
    const s=series[name],r=observe(s),long=observe(s,{cycles:20});
    assert.equal(s.length,facts.samples);
    assert.equal(r.events.length,facts.rising_events);
    if(!facts.first_11_rises_s)continue;
    facts.first_11_rises_s.forEach((value,i)=>same(r.events[i].time,value));
    same(r.elapsed,facts.first_10_cycles_s);
    if(facts.first_20_cycles_s===null)assert.equal(long.elapsed,null);
    else same(long.elapsed,facts.first_20_cycles_s);
  }
  const fig=getJSON(file('figure4.json'));
  for(const [name,r] of Object.entries(fig.periods)){
    const a=observe(series[name]);
    assert(Math.abs(a.period-r.first_10_mean_period_s)<1e-6);
    assert(Math.abs(a.assumed-r.first_10_assume_30hz_s)<1e-6);
  }
  const real=observe(series[ANCHOR],{cycles:'all',to:60});
  same(real.period,audit.anchor.ascending_period_s);
  same(real.assumed,audit.anchor.same_rises_assuming_30hz_s);
  same(observe(series[ANCHOR],{cycles:'all',dir:-1,to:60}).period,audit.anchor.descending_period_s);
  assert.equal(observe(series[SHORT],{cycles:20}).period,null);
  assert.equal(observe(series[DAMPED],{from:300,cycles:'all'}).period,null);
  return {raw,series,groups,files,audit,fig};
}
export const briefLock=()=>Object.fromEntries(['briefs.mjs','REQUESTS.md','trace.mjs','local-router.mjs','measure.mjs','camera/manifest.json','run-briefs.mjs']
  .map(name=>[name,rawHash(path.join(here,name))]));
export function evaluateBriefs(record,series){
  checkRuntime(record);
  assert.equal(record.rows.length,briefs.length);
  const rows=briefs.map((b,i)=>{
    const response=record.rows[i];
    assert.equal(response.id,b.id);
    assert.equal(response.task,'span');
    assert.equal(response.request,hash(JSON.stringify(task(b.note))));
    const decision=inspectRequest(b.note,response);
    const received=answerFromTrace(series[b.file],decision.routed,b);
    return {...b,response,...decision,received};
  });
  const wrong=method=>rows.filter(r=>r[method]!==r.answer).map(r=>r.id);
  const wrongAuto=rows.filter(r=>r.gate&&r.routed!==r.answer).map(r=>r.id);
  const unresolved=rows.filter(r=>!r.gate&&r.answer!=='ask').map(r=>r.id);
  const summary={n:rows.length,wrongLast:wrong('last'),wrongModel:wrong('intent'),wrongFinal:wrong('routed'),wrongAuto,unresolved,
    automatic:rows.filter(r=>r.gate).length,answered:rows.filter(r=>r.received.status==='available').length,
    main:rows[0].received.status==='short'&&rows[1].received.status==='available'&&rows[10].received.period===null&&!wrongAuto.length};
  return {summary,rows};
}
export function cameraData(dir=inputsAt('briefs')) {
  const a=archive();
  const p=n=>getJSON(path.join(dir,n+'.json'));
  assert.deepEqual(p('lock').files,briefLock());
  const run=p('run');
  const evaluated=evaluateBriefs(run,a.series);
  assert.deepEqual(p('summary'),evaluated.summary);
  const {series,...rest}=a;
  return {...rest,...evaluated,env:run.env};
}
