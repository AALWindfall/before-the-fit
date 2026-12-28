// Re-evaluate optional second suggestions. Keep every original hold visible.
import assert from 'node:assert/strict';
import path from 'node:path';
import {hash} from '../spark.mjs';
import {timing} from '../compare.mjs';
import {checkRuntime,policy,rawHash,here,manifest,getJSON,recheck,inputsAt} from './batch.mjs';
import {parsePilot,pilotAsk} from './pilot-prompts.mjs';
import {adjudicate,conflict,offset,positiveSpan} from './reconsider.mjs';

export const extraPolicy=()=>Object.fromEntries([
  'local-router.mjs','pilot-prompts.mjs','reconsider.mjs','read-again.mjs','final-run.mjs','FINAL.md',
].map(name=>[name,rawHash(path.join(here,name))]));
export function reconsider(g,records){
  assert.equal(records.length,g.rows.length);
  const invalid=new Set(g.looked.filter(x=>x.checks.some(q=>!q.valid)).map(x=>x.id));
  return g.rows.map((r,i)=>{
    const item=records[i],old=g.decisions[i];
    assert.equal(item.task,'check');
    assert.equal(item.id,r.id);
    assert.equal(item.request,hash(JSON.stringify(pilotAsk('check',r.note))));
    const review=parsePilot('check',r.note,item);
    const decision=adjudicate(r,old,review,invalid.has(r.id));
    return {...decision,review};
  });
}
export function finalEvidence(dir,input,key) {
  const replay=recheck(path.join(dir,'base'),input,key);
  const lock=getJSON(path.join(dir,'policy.json'));
  assert.deepEqual(lock.rules,extraPolicy());
  assert.deepEqual(lock.baseline,manifest('final',input,key));
  const review=getJSON(path.join(dir,'alternative.json'));
  checkRuntime(review,replay.record.first);
  const decisions=reconsider(replay.g,review.rows);
  const seal=getJSON(path.join(dir,'outcome.json'));
  assert.equal(seal.baseline,replay.receipt.decisions);
  assert.equal(seal.alt,hash(JSON.stringify(review)));
  assert.equal(seal.actions,hash(JSON.stringify(decisions)));
  assert.equal(seal.policy,hash(JSON.stringify(lock)));
  return {...replay,review,decisions,seal};
}
export function summarizeFinal(g,decisions,key){
  assert.equal(key.length,g.rows.length);
  const lookup=new Map(key.map(r=>[r.id,r]));
  assert.equal(lookup.size,key.length);
  const examples=g.rows.map((r,i)=>{
    const d=decisions[i],old=g.decisions[i],label=lookup.get(r.id);
    assert(d.id===r.id&&['clear','incident','uncertain'].includes(label?.label)&&typeof label.cluster==='string');
    const expected=!!r.block||label.label!=='clear';
    const arms={
      keywords:!!r.block||r.keyword,
      ruleAlone:!!r.block||!!offset(r.note)||!positiveSpan(r.note)||!!conflict(r.note),
      first:old.firstHold,second:old.v2Hold,third:old.held,alternate:!!r.block||!d.review.ok,
      addOffset:old.held||!!d.delay,
      withoutModelAppeal:d.fixed||old.held&&(!positiveSpan(r.note)||!!d.veto),
      final:!d.candidate,
    };
    return {id:r.id,cluster:label.cluster,axis:label.axis,label:label.label,expected,arms};
  });
  function stats(rows){
    const ids=fn=>rows.filter(fn).map(x=>x.id);
    const methods=Object.fromEntries(Object.keys(examples[0].arms).map(m=>{
      const missed=ids(x=>x.expected&&!x.arms[m]),extra=ids(x=>!x.expected&&x.arms[m]);
      const held=rows.filter(x=>x.arms[m]).length;
      const clusters=new Set(rows.map(x=>x.cluster));
      const failed=new Set(rows.filter(x=>x.arms[m]!==x.expected).map(x=>x.cluster));
      return [m,{missed,extra,held,proposed:rows.length-held,correct:rows.length-missed.length-extra.length,
        clusters:clusters.size,intact:clusters.size-failed.size}];
    }));
    return {n:rows.length,need:ids(x=>x.expected).length,methods};
  }
  const scores=stats(examples),m=scores.methods;
  const byAxis=Object.fromEntries([...new Set(examples.map(x=>x.axis))].map(axis=>[axis,stats(examples.filter(x=>x.axis===axis))]));
  const changed=examples.filter(x=>x.arms.final!==x.arms.third);
  const improved=changed.filter(x=>x.arms.final===x.expected).map(x=>x.id);
  const worsened=changed.filter(x=>x.arms.final!==x.expected).map(x=>x.id);
  const newMisses=m.final.missed.filter(id=>!m.third.missed.includes(id));
  const target=!newMisses.length&&m.final.extra.length<m.third.extra.length;
  return {scores,byAxis,improved,worsened,newMisses,target,
   reopened:decisions.filter(x=>x.reopen).map(x=>x.id),unsupported:decisions.filter(x=>!x.review.valid).map(x=>x.id),examples};
}
export function resultAt(n) {
  const file=k=>inputsAt('holdout/'+k+'.json');
  const a=finalEvidence(inputsAt('test-'+n),file('inputs'),file('key'));
  const report=summarizeFinal(a.g,a.decisions,getJSON(file('key')));
  const timings=Object.fromEntries(Object.entries({...a.record,appeal:a.review}).map(([k,r])=>[k,timing(r)]));
  return {...a,report,timings};
}
