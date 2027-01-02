// A partner's words stay separate from the instrument readings and decisions.
// The same IDs on another CSV or in a different capture are a different source.
import {canonical,sha} from './review.mjs';

const schema='before-the-fit/partner-notes-1';
export const replyLimit=240;
export const fileLimit=1_000_000;
const shape=(obj,keys)=>obj && typeof obj==='object' && !Array.isArray(obj) &&
  Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k));

function check(ok,code,id=''){
  if(!ok)throw Object.assign(new Error('Partner notes · '+code),{code,id});
}

// "answered" describes a recorded response. It never marks a run as usable.
// An unconfirmed answer can contain a partial reply or just an empty line.
export function checkReply(entry){
  check(shape(entry,['id','status','text']),'format');
  const {id,status,text}=entry;
  check(typeof id==='string' && ['answered','unconfirmed'].includes(status),'format');
  check(typeof text==='string' && text.length<=replyLimit &&
    !/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff\ufffe\uffff]/u.test(text),'text');
  check(status!=='answered'||!!text.trim(),'empty');
  return {id,status,text};
}

function ordered(desk,entries){
  check(Array.isArray(entries) && entries.length<=500,'format');
  const ids=new Set(desk.rows.map(r=>r.id)),byId=new Map();
  for(const item of entries){
    const reply=checkReply(item);
    check(ids.has(reply.id),'unknown');
    check(!byId.has(reply.id),'duplicate',reply.id);
    byId.set(reply.id,reply);
  }
  return [...ids].filter(id=>byId.has(id)).map(id=>byId.get(id));
}

export async function replyFile(desk,entries){
  const rows=ordered(desk,entries);
  check(rows.length>0,'format');
  const payload={schema,source:desk.source,csv:desk.csv,entries:rows};
  return {...payload,seal:await sha(canonical(payload))};
}

export async function verifyReplies(desk,file){
  check(shape(file,['schema','source','csv','entries','seal']) && file.schema===schema,'format');
  check(file.source===desk.source && file.csv===desk.csv,'source');
  const rebuilt=await replyFile(desk,file.entries);
  check(rebuilt.seal===file.seal,'changed');
  return rebuilt.entries;
}

// Re-opening an identical reply is harmless. Conflicting versions require
// an explicit edit in the desk. No import silently replaces existing words.
export function mergeReplies(desk,here,incoming){
  const rows=ordered(desk,here),seen=new Map(rows.map(r=>[r.id,r]));
  for(const item of ordered(desk,incoming)){
    const prior=seen.get(item.id);
    if(!prior)rows.push(item);
    else check(item.text===prior.text && item.status===prior.status,'conflict',item.id);
  }
  return ordered(desk,rows);
}
