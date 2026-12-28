import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
process.env.SPARK_HARNESS ||= path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../.harness');
const {hash}=await import('../../spark.mjs');
const {collect}=await import('../local-router.mjs');
const {save,dataRows}=await import('../batch.mjs');
const {snapshot,checkRecord,trialFile}=await import('./trial.mjs');
const {slotTask,directTask}=await import('./prompts.mjs');
const [target,input,...more]=process.argv.slice(2);
if(!target||more.length)throw Error('Use node field/counting/run.mjs NEW_DIRECTORY [private.csv or notes.json]');
const policy=()=>input?snapshot(input,null):snapshot();
const lock={policy:policy(),startUTC:new Date().toISOString()};
const source=dataRows(input||trialFile('inputs.json'));
if(source.some(r=>!r.note.trim()))throw Error('Every row needs a note.');
fs.mkdirSync(target);
const write=(name,v)=>save(path.join(target,name+'.json'),v);
write('lock',lock);
const digest=x=>hash(JSON.stringify(x));
console.log('Frozen',digest(lock));
const captures=[],decisions=[];
for(const name of input?['first']:['first','repeat']){
 const run=await collect(async query=>{
    for(const r of source)await query(r.id,'direct',directTask(r.note));
    for(const r of source)await query(r.id,'slots',slotTask(r.note));
 });
 write(name,run);
 const result=checkRecord(source,run);
 if(input)write('checks',result);
 captures.push(digest(run));decisions.push(digest(result));
 assert.deepEqual(policy(),lock.policy);
 console.log(name,source.length,decisions.at(-1));
}
write('sealed',{lock:digest(lock),captures,decisions,endUTC:new Date().toISOString()});
console.log('Decisions sealed. No key loaded for scoring.');
