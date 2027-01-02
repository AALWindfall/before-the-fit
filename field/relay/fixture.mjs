// Derive the demo strictly from public decisions. The simulated reply arrives backwards.
import {loadDesk} from '../results.mjs';
import {getJSON} from '../batch.mjs';
import {practiceReadings} from '../return.mjs';
import {issuePlan,makeReply} from './link.mjs';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const here=fileURLToPath(new URL('.',import.meta.url));
const desk=loadDesk();
const source=getJSON(path.resolve(here,'../example/Decisions.json'));
const plan=await issuePlan(desk,source);
const reply=await makeReply(plan,practiceReadings(desk,source.at(-1)).reverse());
const [target,...more]=process.argv.slice(2);
assert.equal(more.length,0);
if(target)fs.mkdirSync(target);
for(const [name,obj] of [['Plan',plan],['Reply',reply]]){
 const str=JSON.stringify(obj,null,2)+'\n';
 if(target)fs.writeFileSync(path.resolve(target,name+'.json'),str,{flag:'wx'});
 else assert.equal(str,fs.readFileSync(path.join(here,'example',name+'.json'),'utf8'));
 console.log(name,obj.key||obj.digest);
}
