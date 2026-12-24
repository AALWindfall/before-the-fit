// Run only after an approved, cached checkpoint and official runtime are available.
import fs from 'node:fs';
import path from 'node:path';
import {infer} from './spark.mjs';
import {readNotes,readText,checkChain} from './records.mjs';
import {audit} from './audit.mjs';
import {questionRun} from './local-questions.mjs';
import {file,coreFiles,experimentFiles,hashes,cohorts,inspectExperiment,rowSignature,readExtra} from './compare.mjs';
const [action,out,dir,...rest]=process.argv.slice(2);
if(!out||rest.length||!['challenge','second'].includes(action)||(action==='second')!==!!dir)
  throw Error('Use node local.mjs challenge OUT or node local.mjs second OUT CAPTURE_DIR');
fs.mkdirSync(out);
const write=(name,v)=>fs.writeFileSync(path.join(out,name),JSON.stringify(v,null,2)+'\n',{flag:'wx'});
if(action==='challenge') {
  const source=readNotes(readText(file('pairs.csv')));
  const lock={kind:'paired-challenge/1',files:hashes(experimentFiles),utc:new Date().toISOString()};
  write('challenge-lock.json',lock);
  console.log('Input, prompts, rules, labels and scorer frozen', lock.utc,lock.files['pairs.csv']);
  const result=await infer(source.map(({id,note})=>({id,note})));
  checkChain(source,result);
  const first={...result,endUTC:new Date().toISOString()};
  write('pairs-first.json',first);
  console.log('Fresh initial calls',first.acquired,first.released);
  const extra=await questionRun(cohorts(first));
  const record={first,extra};
  write('challenge.json',record);
  const {summary}=inspectExperiment(lock,record);
  write('challenge-summary.json',summary);
  console.log('First / second / combined',JSON.stringify(summary));
} else {
  const data=audit(dir);
  const lock={kind:'second-look/1',source:rowSignature(data.rows),files:hashes(coreFiles),utc:new Date().toISOString()};
  write('second-lock.json',lock);
  const batch=await questionRun([{name:'local',rows:data.rows}]);
  write('second.json',batch);
  const x=readExtra(out,data);
  console.log('Checked',x.active.length,'new holds',x.active.filter(r=>r.hold).length);
}
