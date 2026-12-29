// Post-study teaching aid. It never reads the answer key or changes a recorded run.
import {compute,keys,mentions} from './count.mjs';

const schema='before-the-fit/count-practice/v1';
const offsets='Unicode code points, zero-based, end exclusive';
const formula='(stop - start) / stride';
const byKey=fn=>Object.fromEntries(keys.map(k=>[k,fn(k)]));
const numeric=k=>k==='stop'||k==='written';
export const emptyPractice=()=>byKey(()=>({value:null,source:null}));

// Preserve whole clauses for context. Only the exact numeral is highlighted for a count.
// RegExp indices (including those returned by mentions) are UTF-16 code units.
export function choices(note,key){
 const options=[];
 for(const {0:context,index} of note.matchAll(/[^，。！？；,;!?\r\n]+/gu)){
  const first=[...note.slice(0,index)].length;
  const numbers=numeric(key)?mentions(context).filter(m=>m.value>0):[];
  const add=(at,quote,value)=>{
   const from=first+[...context.slice(0,at)].length;
   options.push({source:{from,to:from+[...quote].length,quote,context,contextFrom:first},value});
  };
  if(numbers.length)for(const m of numbers)add(m.index,m.word,m.value);
  else add(0,context,null);
 }
 return options;
}

// A citation proves location, not interpretation. An unknown may retain its citation.
function calculate(note,answers){
 const fields=byKey(key=>{
  const {value,source}=answers[key];
  if(source===null&&value===null)return null;
  const found=choices(note,key).find(({source:s})=>s.from===source?.from&&s.to===source.to&&
    s.quote===source.quote&&s.context===source.context&&s.contextFrom===source.contextFrom);
  if(!found)throw Error('Missing or invalid source for '+key);
  const allowed=numeric(key)?[found.value]:key==='start'?[0,1]:[1,2];
  if(value!==null&&!allowed.includes(value))throw Error('Invalid value for '+key);
  return value;
 });
 if(fields.stop!==null&&fields.written!==null&&answers.stop.source.from===answers.written.source.from)
   throw Error('Use distinct mentions for stop and written');
 return compute(fields);
}

export function practiceRecord({id,note,fields,labels},answers){
 const result=calculate(note,answers);
 return {schema,purpose:'teaching only',id,note,offsets,
   spark:{fields:byKey(k=>fields[k]),verdict:labels.model},
   answers:byKey(k=>{
    const {value,source}=answers[k];
    return {value,source:source&&{...source}};
   }),formula,result};
}

// Recompute from the downloaded JSON alone. This is a consistency check, not authentication.
export function replayPractice(record){
 if(record?.schema!==schema||record.offsets!==offsets||record.purpose!=='teaching only'||
    record.formula!==formula||typeof record.note!=='string')
   throw Error('Invalid counting practice record');
 const result=calculate(record.note,record.answers);
 if(record.result?.cycles!==result.cycles||record.result.label!==result.label)
   throw Error('Stored calculation disagrees with the selected fields');
 return result;
}
