// Supplement the original review. The earlier notebook digest and decisions
// do not depend on this optional ranking or on the extra request.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {hash,base} from '../../spark.mjs';
import {inputsAt,checkRuntime,getJSON,rawHash} from '../batch.mjs';
import {finalEvidence} from '../read-again.mjs';
import {follow} from './ask.mjs';
import {priority,ordered} from './priority.mjs';
import {at,checkItem,digest} from './source.mjs';

export function companion(desk,capture=inputsAt('desk'),file=path.join(base,'trials.csv')){
 const original=finalEvidence(capture,file,desk.demo?path.join(base,'key.json'):null);
 assert.equal(rawHash(file),desk.csv);
 const add=desk.demo?at('desk.json'):path.join(capture,'clarify.json');
 const extra=fs.existsSync(add)?getJSON(add):null;
 if(desk.demo)assert(extra);
 if(extra){
  assert.equal(extra.csv,desk.csv);
  assert.equal(extra.anchor,desk.source);
  assert.equal(extra.run.rows.length,desk.rows.length);
  checkRuntime(extra.run,original.record.first);
  assert.equal(digest({csv:extra.csv,anchor:extra.anchor,run:extra.run}),extra.seal);
 }
 const cards=desk.rows.map((r,i)=>{
  const row=extra?.run.rows[i]??null;
  if(row)checkItem(r,row,'clarify',follow);
  const earlier=original.g.decisions[i],later=original.decisions[i];
  const followups=original.g.looked.find(t=>t.id===r.id)?.checks||[];
  assert.equal(earlier.id,r.id);assert.equal(later.id,r.id);
  return {...priority(r,row),response:row,
   detail:{delay:later.delay||earlier.cue,excerpt:earlier.excerpt,focus:earlier.focus,
    veto:later.veto,proof:later.proof,protected:later.fixed,altValid:later.review.valid,altUsable:later.review.ok,
    checked:followups.map(({axis,state,valid})=>({axis,state,valid}))}};
 });
 return {source:desk.source,full:!!extra,signature:extra?.seal??null,
    order:ordered(cards).map(c=>c.id),cards};
}
export function makeSupport(desk,run){
 const packet={csv:desk.csv,anchor:desk.source,run};
 return {...packet,seal:hash(JSON.stringify(packet))};
}
