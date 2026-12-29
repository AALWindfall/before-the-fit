// No answer file is parsed here. Only its raw byte digest goes into the lock.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
process.env.SPARK_HARNESS ||= fileURLToPath(new URL('../../.harness',import.meta.url));
const {collect}=await import('../local-router.mjs');
const {requestBody}=await import('../../spark.mjs');
const {dataRows,save}=await import('../batch.mjs');
const {follow}=await import('./ask.mjs');
const {digest,replayOne,scope,at}=await import('./source.mjs');
const [target,...extra]=process.argv.slice(2);
if(!target||extra.length)throw Error('Use node field/queue/run.mjs NEW_DIRECTORY');
const source=dataRows(at('inputs.json'));
assert.equal(source.length,120);
source.forEach(({id},i)=>assert.equal(id,'Q'+String(i+1).padStart(3,'0')));
const lock={scope:scope(),startUTC:new Date().toISOString()};
fs.mkdirSync(target);
const write=(file,x)=>save(path.join(target,file+'.json'),x);
write('lock',lock);
console.log('Frozen',digest(lock));
const runs=[],answers=[];
for(const name of ['first','repeat']){
 const batch=await collect(async query=>{
  for(const row of source)await query(row.id,'first',requestBody(row.note));
  for(const row of source)await query(row.id,'clarify',follow(row.note));
 });
 write(name,batch);
 const results=replayOne(source,batch);
 runs.push(digest(batch));answers.push(digest(results));
 assert.deepEqual(scope(),lock.scope);
 console.log(name,batch.rows.length,answers.at(-1));
}
const seal={lock:digest(lock),runs,answers,endUTC:new Date().toISOString()};
write('sealed',seal);
console.log('Two runs sealed. No key parsed.');
