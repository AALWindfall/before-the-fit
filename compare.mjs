// Replay and score the optional second look. A label never enters a request.
import assert from 'node:assert/strict';
import path from 'node:path';
import {base,pin,checkpoint,hash} from './spark.mjs';
import {assess,score} from './audit.mjs';
import {digest,readNotes,readText,checkChain} from './records.mjs';
import {axes,secondLook} from './questions.mjs';

export const file=f=>path.join(base,f);
export const doc=f=>JSON.parse(readText(file(f)));
export const coreFiles=['spark.mjs','capture.mjs','records.mjs','audit.mjs','questions.mjs','local-questions.mjs',
  'crosscheck.mjs','compare.mjs','upstream.json','local.mjs'];
export const experimentFiles=[...coreFiles,'PROTOCOL.md','SECOND.md','trials.csv','key.json','run.json',
  'edge.csv','edge-key.json','edge-run.json','pairs.csv','pairs-key.json'];
export const hashes=names=>Object.fromEntries(names.map(f=>[f,digest(file(f))]));
export function checkRuntime(run) {
  assert.equal(run.env.harness,pin);
  assert.deepEqual(run.env.weights,checkpoint);
}
export function firstPass(name,csv,run) {
  checkRuntime(run);
  const source=readNotes(readText(file(csv)));
  checkChain(source,run);
  return {name,rows:source.map((r,i)=>assess(r,run.rows[i]))};
}
export function cohorts(first) {
  return [firstPass('primary','trials.csv',doc('run.json')),
    firstPass('hard','edge.csv',doc('edge-run.json')),firstPass('pairs','pairs.csv',first)];
}
// Keep the order of each call. Equal notes are allowed but equal IDs across a batch are not.
export function applyBatch(groups,batch) {
  const n=groups.reduce((k,g)=>k+g.rows.filter(r=>r.propose).length*axes.length,0);
  assert.equal(batch.acquired,n);
  assert.equal(batch.released,n);
  assert.equal(batch.rows.length,n);
  if(n) checkRuntime(batch);
  let offset=0;
  return groups.map(({name,rows})=>{
    const looked=rows.filter(r=>r.propose).map(row=>{
      const z=batch.rows.slice(offset,offset+=axes.length);
      for(const r of z) {
        assert.equal(r.name,name);
        assert.ok(Number.isFinite(r.ms)&&r.ms>=0&&typeof r.raw==='string');
      }
      return secondLook(row,z);
    });
    const holds=looked.filter(x=>x.hold).map(x=>x.id);
    return {name,rows,looked,holds};
  });
}
export const rowSignature=rows=>hash(JSON.stringify(rows.map(r=>[r.id,r.length,r.cycles,r.seconds,r.note,r.response,r.propose])));
export function timing(run) {
  const ms=run.rows.map(x=>x.ms).sort((a,b)=>a-b);
  const n=ms.length;
  return {requests:n,startup:run.env?.startedMs??null,first:run.rows[0]?.ms??null,
    sum:+ms.reduce((a,b)=>a+b,0).toFixed(1),
    median:n?+((ms[Math.floor((n-1)/2)]+ms[Math.floor(n/2)])/2).toFixed(2):null};
}
export function evaluateGroup({name,rows,looked},key,byAxis) {
  const answers=new Map(looked.map(x=>[x.id,x]));
  const evaluate=(hold)=>{
    const decision=r=>!!r.propose&&!hold(answers.get(r.id));
    return score(rows.map(r=>({...r,propose:decision(r)})),key).spark;
  };
  const raw=score(rows,key);
  const result={rows:rows.length,firstExact:raw.exact,checked:answers.size,
    numeric:raw.numeric,keywords:raw.keyword,first:raw.spark,
    clauses:evaluate(x=>x.cues.length),questions:evaluate(x=>x.reasons.length),
    combined:evaluate(x=>x.hold),
    invalid:looked.flatMap(x=>x.checks.filter(q=>!q.valid).map(q=>[x.id,q.axis]))};
  if(byAxis) {
    assert.equal(name,'pairs');
    assert.equal(rows.length,48);
    assert.equal(Object.keys(byAxis).length,rows.length);
    result.byAxis={};
    for(const axis of axes) {
      const subset=rows.filter(r=>byAxis[r.id]===axis);
      assert.equal(subset.length,16);
      for(let i=0;i<16;i+=2) {
        const a=subset[i],b=subset[i+1];
        for(const k of ['length','seconds','cycles']) assert.equal(a[k],b[k]);
        assert.ok(!a.block&&!b.block&&a.note!==b.note);
        assert.notEqual(key[a.id]==='clear',key[b.id]==='clear');
      }
      const wanted=subset.filter(r=>key[r.id]!=='clear'&&r.propose);
      const clear=subset.filter(r=>key[r.id]==='clear'&&r.propose);
      const count=(list,f)=>list.filter(r=>f(answers.get(r.id))).length;
      const flagged=x=>['flag','doubt'].includes(x.checks.find(c=>c.axis===axis).state);
      const both=x=>x.hold;
      const queue=method=>new Set([...result[method].falsePass,...result[method].falseHold]);
      const pairs=method=>{
        const bad=queue(method);
        return subset.filter((r,i)=>i%2===0&&!bad.has(r.id)&&!bad.has(subset[i+1].id)).length;
      };
      result.byAxis[axis]={missedFirst:wanted.length,sameAxisFlags:count(wanted,flagged),
        caughtCombined:count(wanted,both),eligibleClear:clear.length,sameAxisExtraFlags:count(clear,flagged),
        addedHolds:count(clear,both),correctPairsFirst:pairs('first'),correctPairsCombined:pairs('combined')};
    }
    result.exactPairs=rows.filter((r,i)=>i%2===0&&r.state===key[r.id]&&rows[i+1].state===key[rows[i+1].id]).length;
  }
  return result;
}
export function inspectExperiment(lock,record) {
  assert.equal(lock.kind,'paired-challenge/1');
  assert.deepEqual(lock.files,hashes(experimentFiles));
  const {first,extra}=record;
  const groups=applyBatch(cohorts(first),extra);
  if(extra.rows.length) {
    for(const k of ['harness','build','weights','settings','generation','platform','arch','gpu','node'])
      assert.deepEqual(extra.env[k],first.env[k]);
  }
  const pairs=doc('pairs-key.json');
  const keys=[doc('key.json'),doc('edge-key.json'),pairs.key];
  const totals=groups.map((g,i)=>evaluateGroup(g,keys[i],g.name==='pairs'?pairs.axis:null));
  const summary={first:timing(first),extra:timing(extra),datasets:Object.fromEntries(groups.map((g,i)=>[g.name,totals[i]]))};
  return {groups,summary,keys};
}
export function shippedExperiment(activeRows) {
  const record=doc('challenge.json');
  const {groups,summary,keys}=inspectExperiment(doc('challenge-lock.json'),record);
  assert.deepEqual(summary,doc('challenge-summary.json'));
  assert.equal(rowSignature(activeRows),rowSignature(groups[0].rows));
  const id=hash(JSON.stringify(record));
  return {id,summary,active:groups[0].looked,
    examples:groups.slice(1).map((g,i)=>({...g,key:keys[i+1]}))};
}
export function readExtra(dir,data) {
  const get=f=>JSON.parse(readText(path.join(dir,f)));
  const lock=get('second-lock.json'), batch=get('second.json');
  assert.equal(lock.kind,'second-look/1');
  assert.deepEqual(lock.files,hashes(coreFiles));
  assert.equal(lock.source,rowSignature(data.rows));
  if(batch.rows.length) {
    for (const k of ['harness','build','weights','generation']) assert.deepEqual(batch.env[k],data.env[k]);
  }
  const [active]=applyBatch([{name:'local',rows:data.rows}],batch);
  return {id:hash(JSON.stringify([lock,batch])),summary:{extra:timing(batch)},active:active.looked,examples:[]};
}
