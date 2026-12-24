// Authorize and provision the pinned model and runtime FIRST. No automatic downloads.
import fs from 'node:fs';
import path from 'node:path';
import {base,infer} from './spark.mjs';
import {readNotes,readText,digest,checkChain} from './records.mjs';
const [out,custom,...extra]=process.argv.slice(2);
if(!out||extra.length)throw Error('Usage: node capture.mjs NEW_DIRECTORY [my-trials.csv]');
const input=custom?path.resolve(custom):path.join(base,'trials.csv');
const rows=readNotes(readText(input));
const pins=['spark.mjs','records.mjs','capture.mjs',...custom?[]:['PROTOCOL.md','key.json']];
const locked=Object.fromEntries(pins.map(f=>[f,digest(path.join(base,f))]));
locked['trials.csv']=digest(input);
fs.mkdirSync(out);
fs.copyFileSync(input,path.join(out,'trials.csv'),fs.constants.COPYFILE_EXCL);
const lock={cohort:custom?'custom':'teaching-v1',locked,utc:new Date().toISOString()};
const save=(name,data)=>fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
save('lock.json',lock);
console.log('Locked:',JSON.stringify(lock));
const run=await infer(rows.map(({id,note})=>({id,note})),r=>console.log(r.id,r.finish,r.ms+'ms',custom?'':r.raw));
checkChain(rows,run);
save('run.json',{...run,endUTC:new Date().toISOString()});
console.log('SparkACEHarness • local requests',run.acquired,'released',run.released);

