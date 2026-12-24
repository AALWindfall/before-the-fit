// Secondary, harder cohort. Written after seeing B3. Keep separate from the primary score.
// The primary protocol's classes and review definitions apply. Each pair has the same readings.
// Success per pair requires both 3-way labels correct. Show every miss and any false passes.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {base} from './spark.mjs';
import {digest,readText} from './records.mjs';
import {audit,score} from './audit.mjs';
const [out,...extra]=process.argv.slice(2);
if(!out||extra.length)throw Error('Usage: node edge.mjs NEW_DIRECTORY');
const p=name=>path.join(base,name);
const pre={utc:new Date().toISOString(),input:digest(p('edge.csv')),key:digest(p('edge-key.json')),protocol:digest(p('PROTOCOL.md')),scorer:digest(p('audit.mjs'))};
fs.writeFileSync(out+'-pre.json',JSON.stringify(pre,null,2)+'\n',{flag:'wx'});
console.log('Separate post-primary cohort locked',pre);
execFileSync(process.execPath,[p('capture.mjs'),out,p('edge.csv')],{stdio:'inherit'});
const {rows,stats}=audit(out),key=JSON.parse(readText(p('edge-key.json')));
const report=score(rows,key);
const pairs=rows.filter((_,i)=>i%2===0 && rows[i].state===key[rows[i].id] && rows[i+1].state===key[rows[i+1].id]).length;
console.log(JSON.stringify({stats,report,pairs}));

