// Strict UTF-8 CSV, one logical line per observation. No formulas or evaluation.
import fs from 'node:fs';
import {hash,requestBody} from './spark.mjs';
export const readText=f=>new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(f)).replace(/\r\n/g,'\n');
export const digest=f=>hash(readText(f));
const header='id,length_mm,cycles,seconds,note';
function columns(line){
 const fields=[];
 let pos=0;
 for(;;){
  let value='';
  if(line[pos]==='"'){
   pos++;let closed=false;
   while(pos<line.length){
    if(line[pos]==='"'){
     pos++;
     if(line[pos]!=='"'){closed=true;break}
    }
    value+=line[pos++];
   }
   if(!closed)throw Error('Unclosed CSV field');
  }else{
   while(pos<line.length && line[pos]!==','){
    if(line[pos]==='"')throw Error('Unexpected quote in CSV field');
    value+=line[pos++];
   }
  }
  fields.push(value);
  if(pos===line.length)return fields;
  if(line[pos++]!==',')throw Error('Expected comma after CSV field');
 }
}
export function readNotes(text){
 if(text.length>500000 || /[\0-\x09\x0b-\x1f\ufffe\uffff]/u.test(text))throw Error('Unsupported size or control character');
 const [names,...lines]=text.replace(/\n$/,'').split('\n');
 if(names!==header||lines.length<1||lines.length>500)throw Error('Expected '+header+' and 1 to 500 rows');
 const ids=new Set();
 return lines.map((line,i)=>{
  const fields=columns(line);
  const [id,length,cycles,seconds,note]=fields;
  if(fields.length!==5||!/^[A-Za-z][A-Za-z0-9_-]{0,19}$/.test(id)||ids.has(id.toUpperCase())||note.length>240||[length,cycles,seconds].some(v=>v.length>20))throw Error('Invalid or duplicate row at line '+(i+2));
  ids.add(id.toUpperCase());
  return {id,length,cycles,seconds,note};
 });
}
export const payloadHash=note=>hash(JSON.stringify(requestBody(note)));
export function checkChain(source,run){
 if(run.acquired!==source.length||run.released!==source.length||run.rows.length!==source.length)throw Error('Incomplete gateway record');
 source.forEach(({id,note},i)=>{
  const r=run.rows[i];
  if(id!==r.id||payloadHash(note)!==r.request)throw Error('Row / request mismatch at '+id);
 });
}

