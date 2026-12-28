import assert from 'node:assert/strict';
import path from 'node:path';
import {rawHash,getJSON,inputsAt,recheck,checkRuntime} from './batch.mjs';
import {scoreRecorded,compare,grade} from './grade.mjs';
import {finalEvidence,resultAt,reconsider} from './read-again.mjs';
import {assess} from '../audit.mjs';
import {base,hash} from '../spark.mjs';
import {applyBatch,doc,inspectExperiment} from '../compare.mjs';
import {checkChain} from '../records.mjs';
import {candidatePrompts,parsePilot,pilotAsk} from './pilot-prompts.mjs';

function double(a,b,appeal=false){
  const checks=compare(a,b);
  if(appeal){
    for(const [i,row] of a.review.rows.entries()){
      const other=b.review.rows[i];
      for(const k of ['id','raw','request','finish'])if(row[k]!==other[k])checks.changes.push({id:row.id,field:k});
    }
    checks.requests+=a.review.rows.length;
    checks.decisionFlips=a.decisions.filter((x,i)=>x.candidate!==b.decisions[i].candidate).map(x=>x.id);
  }
  return checks;
}
function compact(d){
  return Object.fromEntries(Object.entries(d).map(([k,v])=>[k,{
    missed:v.missed.length,extra:v.extra.length,held:v.held,correct:v.correct,
    ...(v.intact==null?{}:{intact:v.intact,clusters:v.clusters})}]));
}
function displayRows(g,labels,extra,decisions){
  const key=new Map(labels.map(x=>[x.id,x]));
  return g.rows.map((x,i)=>{
    const d=g.decisions[i],label=key.get(x.id),review=decisions?.[i];
    const follow=g.looked.find(l=>l.id===x.id);
    return {id:x.id,note:x.note,axis:label.axis,label:label.label,why:label.reason,
      first:d.firstHold,second:d.v2Hold,third:d.held,final:review?!review.candidate:d.held,
      raw:x.response.raw,request:x.response.request,ms:x.response.ms,cues:follow?.cues??[],
      checks:follow?.checks.map(c=>({axis:c.axis,raw:c.reply.raw,request:c.reply.request}))??[],
      lens:d.excerpt,sub:d.focus,offset:review?.delay||d.cue,appeal:review?.reopen??false,
      answer:extra?.rows[i]?.raw||null};
  });
}
export function probes(){
  const notes=getJSON(inputsAt('probe/notes.json')),first=getJSON(inputsAt('probe/first.json')),extra=getJSON(inputsAt('probe/extra.json'));
  checkChain(notes,first);checkRuntime(first);checkRuntime(extra,first);
  const list=notes.map((n,i)=>assess(n,first.rows[i]));
  const [result]=applyBatch([{name:'probe',rows:list.map(x=>({...x,propose:true}))}],extra);
  const out=list.map((r,i)=>{
    const v=result.looked[i];
    return {id:r.id,note:r.note,first:r.state,quote:r.quote,valid:r.copy,clock:v.checks[1].state,held:!r.propose||v.hold,cues:v.cues};
  });
  assert.deepEqual(out,getJSON(inputsAt('probe/summary.json')));
  return out;
}
export function experiments(){
  const prev=n=>scoreRecorded(inputsAt('run-'+n),inputsAt('unseen/inputs.json'),inputsAt('unseen/key.json'));
  const x=prev('a'),y=prev('b'),a=resultAt('a'),b=resultAt('b');
  const blind=displayRows(x.g,getJSON(inputsAt('unseen/key.json')));
  const fresh=displayRows(a.g,getJSON(inputsAt('holdout/key.json')),a.review,a.decisions);
  const old=double(x,y),again=double(a,b,true);
  const pair=recheck(inputsAt('pairs'),path.join(base,'pairs.csv'),path.join(base,'pairs-key.json'));
  const pk=doc('pairs-key.json');
  const keyed=pair.g.rows.map(({id})=>({id,label:pk.key[id],axis:pk.axis[id]==='clock'?'timing':pk.axis[id]}));
  const regression=grade(pair.g,keyed);
  const example=displayRows(pair.g,keyed).find(r=>r.id==='P17');
  const {groups,keys}=inspectExperiment(doc('challenge-lock.json'),doc('challenge.json'));
  const pilot=getJSON(inputsAt('development.json'));
  checkRuntime(pilot);
  const devRows=[...groups.map((g,i)=>g.rows.map(r=>({...r,truth:!!r.block||keys[i][r.id]!=='clear'}))),
    x.g.rows.map((r,i)=>({...r,truth:x.summary.scored[i].truth}))].flat();
  let n=0;
  const grid={};
  for(const k of Object.keys(candidatePrompts)){
    const result={missed:[],extra:[],invalid:[]};
    for(const r of devRows){
      const answer=pilot.rows[n++];
      assert.equal(answer.id,r.id);
      assert.equal(answer.task,k);
      assert.equal(hash(JSON.stringify(pilotAsk(k,r.note))),answer.request);
      const res=parsePilot(k,r.note,answer);
      if(!res.valid)result.invalid.push(r.id);
      if(res.ok&&!r.block&&r.truth)result.missed.push(r.id);
      if(!res.ok&&!r.truth)result.extra.push(r.id);
    }
    grid[k]=result;
  }
  assert.equal(n,pilot.rows.length);
  const responseFor=g=>g.rows.map(r=>pilot.rows.find(x=>x.task==='check'&&x.id===r.id));
  const later=reconsider(x.g,responseFor(x.g));
  const exploratory={missed:later.filter((d,i)=>d.candidate&&x.summary.scored[i].truth).map(d=>d.id),
    extra:later.filter((d,i)=>!d.candidate&&!x.summary.scored[i].truth).map(d=>d.id)};
  const report={
    development:{rows:devRows.length,requests:n,grid,exploratory},
    regression:{...regression.scores,methods:compact(regression.scores.methods)},
    unseen:{...x.summary.scores,methods:compact(x.summary.scores.methods),target:x.summary.delta.strictTarget,
      change:x.summary.delta,unsupported:x.summary.unsupported,times:[x.times,y.times],repeat:old},
    holdout:{...a.report.scores,methods:compact(a.report.scores.methods),target:a.report.target,
      change:{improved:a.report.improved,worsened:a.report.worsened,newMisses:a.report.newMisses},
      unsupported:a.report.unsupported,times:[a.timings,b.timings],repeat:again},
  };
  const slim=rows=>rows.map(({id,first,second,third,final})=>({id,first,second,third,final}));
  const results={unseen:slim(blind),holdout:slim(fresh)};
  return {report,results,blind,fresh,example,probes:probes()};
}
export function loadDesk(dir=inputsAt('desk'),source=path.join(base,'trials.csv'),demo=true){
  const a=finalEvidence(dir,source,demo?path.join(base,'key.json'):null);
  const rows=a.g.rows.map((r,i)=>{
    const decision=a.decisions[i],old=a.g.decisions[i];
    return {...r,alt:a.review.rows[i],altQuote:decision.review.quote,
      appeal:decision.reopen,candidate:decision.candidate,earlierHold:old.held,
      responses:a.g.looked.find(x=>x.id===r.id)?.checks.map(c=>c.reply)??[]};
  });
  const packet={demo,csv:rawHash(source),rows,env:a.record.first.env,seal:a.seal};
  return {...packet,source:hash(JSON.stringify(packet))};
}
