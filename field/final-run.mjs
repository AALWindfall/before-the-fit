// Lock before calling the unmodified baseline. This file never parses the answer key.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const field=path.dirname(fileURLToPath(import.meta.url));
process.env.SPARK_HARNESS ||= path.resolve(field,'../.harness');
const {save,recheck,manifest,checkRuntime}=await import('./batch.mjs');
const {hash}=await import('../spark.mjs');
const {collect}=await import('./local-router.mjs');
const {pilotAsk}=await import('./pilot-prompts.mjs');
const {extraPolicy,reconsider}=await import('./read-again.mjs');
const [out,input,key,...rest]=process.argv.slice(2);
if(!out||!input||rest.length) throw Error('Usage: node field/final-run.mjs OUT notes.json|trials.csv [answer-key.json]');
fs.mkdirSync(out);
const write=(k,v)=>save(path.join(out,k+'.json'),v);
const lock={rules:extraPolicy(),baseline:manifest('final',input,key),utc:new Date().toISOString()};
write('policy',lock);
console.log('Frozen',hash(JSON.stringify(lock)));
const baseline=path.join(out,'base');
execFileSync(process.execPath,[path.join(field,'run.mjs'),baseline,'final',input,...key?[key]:[]],{stdio:'inherit',windowsHide:true});
const {g,receipt,record}=recheck(baseline,input,key);
const alt=await collect(async query=>{
  for(const r of g.rows)await query(r.id,'check',pilotAsk('check',r.note));
});
write('alternative',alt);
checkRuntime(alt,record.first);
const decisions=reconsider(g,alt.rows);
assert.deepEqual(lock.rules,extraPolicy());
assert.deepEqual(lock.baseline,manifest('final',input,key));
write('outcome',{policy:hash(JSON.stringify(lock)),baseline:receipt.decisions,
  alt:hash(JSON.stringify(alt)),actions:hash(JSON.stringify(decisions)),utc:new Date().toISOString()});
console.log('Recorded',g.rows.length,'notes. Key unopened for scoring.');
