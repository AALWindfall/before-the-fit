import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {hash,requestBody} from '../../spark.mjs';
import {assess} from '../../audit.mjs';
import {rawHash,checkRuntime} from '../batch.mjs';
import {follow} from './ask.mjs';
import {priority} from './priority.mjs';

export const folder=path.dirname(fileURLToPath(import.meta.url));
export const at=name=>path.join(folder,name);
export const digest=x=>hash(JSON.stringify(x));
export function scope(input=at('inputs.json'),key=at('key.json')){
 const files=['PROTOCOL.md','priority.mjs','signals.mjs','ask.mjs','source.mjs','run.mjs','score.mjs',
  '../reconsider.mjs','../local-router.mjs','../batch.mjs','../../spark.mjs','../../audit.mjs','../../records.mjs','../../upstream.json'];
 const rules=Object.fromEntries(files.map(f=>[f,rawHash(at(f))]));
 return {format:'btf/priority-1',input:rawHash(input),key:key?rawHash(key):null,rules};
}
export function checkItem(r,c,task,request){
 assert.equal(r.id,c.id);
 assert.equal(c.task,task);
 assert.equal(c.request,digest(request(r.note)));
}
export function replayOne(rows,capture){
 checkRuntime(capture);
 const n=rows.length;
 assert.equal(capture.rows.length,2*n);
 return rows.map((r,i)=>{
   const first=capture.rows[i],second=capture.rows[i+n];
   checkItem(r,first,'first',requestBody);checkItem(r,second,'clarify',follow);
   const row=assess(r,first);
   return {...priority(row,second),state:row.state,quote:row.quote};
 });
}
