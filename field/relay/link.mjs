// A ticket is an *empty* repeat plan. A return only adds entered rows.
// Digests detect accidental mixing. A sender can recompute them. They are not signatures.
import {returnPlan,validateRows} from '../return.mjs';
import {canonical,sha,verifyLedger} from '../review.mjs';
import {positive} from '../../audit.mjs';
import {readNotes} from '../../records.mjs';
import {header} from '../bench.mjs';

export const PLAN='before-the-fit/plan-1', REPLY='before-the-fit/reply-1';
export const csvHeader=header+',revision,plan';
const expected=(obj,fields)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===fields.length&&fields.every(k=>Object.hasOwn(obj,k));
const hashed=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const check=(pass,code='format',id='')=>{if(!pass)throw Object.assign(new Error('Repeat sheet: '+code),{code,id})};
const hash=async body=>sha(canonical(body));
const isId=id=>typeof id==='string'&&/^R[0-9]{3,6}$/.test(id);
const clone=x=>JSON.parse(JSON.stringify(x));

async function make(seal,revision,demo,slots){
 const body={schema:PLAN,seal,revision,demo,slots};
 return {...body,key:await hash(body)};
}
export async function issuePlan(desk,history){
 const ledger=await verifyLedger(desk,history);
 const snap=ledger.at(-1);
 const slots=returnPlan(desk,snap).map(({id,length})=>({id,length}));
 return make(snap.seal,snap.revision,!!desk.demo,slots);
}
export async function checkPlan(plan){
 check(expected(plan,['schema','seal','revision','demo','slots','key']));
 const {schema,seal,revision,demo,slots,key}=plan;
 check(schema===PLAN&&hashed(seal)&&hashed(key)&&typeof demo==='boolean');
 check(Number.isInteger(revision)&&revision>0&&revision<=100&&Array.isArray(slots)&&slots.length&&slots.length<=500);
 const ids=new Set();
 for(const r of slots){
   check(expected(r,['id','length'])&&isId(r.id)&&!ids.has(r.id));
   check(typeof r.length==='string'&&r.length.length<=20&&positive(r.length)!=null,'length',r.id);
   ids.add(r.id);
 }
 const clean=await make(seal,revision,demo,clone(slots));
 check(clean.key===key,'checksum');
 return clean;
}
const packText=s=>{
 const bytes=new TextEncoder().encode(s);let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text).replaceAll('/','_').replaceAll('+','-').replace(/=+$/,'');
};
const unpackText=s=>{
 check(typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s));
 const text=atob(s.replaceAll('_','/').replaceAll('-','+'));
 const value=new TextDecoder('utf8',{fatal:true}).decode(Uint8Array.from(text,c=>c.charCodeAt(0)));
 check(packText(value)===s,'checksum');
 return value;
};
// ASCII packet, no notes, raw readings, source CSV, model replies, or fit.
// The fragment never belongs in an HTTP query string.
export function fragment(plan){
 const slots=plan.slots.map(x=>[x.id,x.length]);
 return '#p1.'+packText(JSON.stringify([plan.seal,plan.revision,plan.demo?1:0,slots,plan.key.slice(0,24)]));
}
export async function readFragment(s){
 check(typeof s==='string'&&s.length<=32000&&s.startsWith('#p1.'));
 const v=JSON.parse(unpackText(s.slice(4)));
 check(Array.isArray(v)&&v.length===5&&[0,1].includes(v[2]));
 const [seal,revision,flag,rows,tag]=v;
 check(hashed(seal)&&Number.isInteger(revision)&&Array.isArray(rows)&&rows.length>0&&rows.length<=500);
 const slots=rows.map(row=>{check(Array.isArray(row)&&row.length===2&&isId(row[0])&&typeof row[1]==='string');return {id:row[0],length:row[1]}});
 const plan=await make(seal,revision,!!flag,slots);
 check(plan.key.slice(0,24)===tag,'checksum');
 return checkPlan(plan);
}
function align(plan,readings){
 check(Array.isArray(readings)&&readings.length>0,'empty');
 check(readings.length<=500);
 const wanted=new Map(plan.slots.map(r=>[r.id,r.length])),seen=new Map();
 for(const r of readings){
   check(expected(r,['id','length','cycles','seconds','note'])&&isId(r.id),'format');
   check(wanted.has(r.id),'unknown',r.id);
   check(!seen.has(r.id),'duplicate',r.id);
   check(r.length===wanted.get(r.id),'length',r.id);
   check([r.cycles,r.seconds,r.note].every(v=>typeof v==='string'));
   seen.set(r.id,r);
 }
 const rows=plan.slots.flatMap(r=>seen.has(r.id)?[{...seen.get(r.id)}]:[]);
 validateRows(plan.slots,rows);
 return rows;
}
export async function makeReply(plan,readings){
 plan=await checkPlan(plan);
 align(plan,readings);
 const body={schema:REPLY,plan:plan.key,readings:clone(readings)};
 return {...body,digest:await hash(body)};
}
export async function receive(plan,packet){
 plan=await checkPlan(plan);
 check(expected(packet,['schema','plan','readings','digest'])&&packet.schema===REPLY&&hashed(packet.digest));
 check(packet.plan===plan.key,'otherPlan');
 const rows=align(plan,packet.readings);
 const {digest,...body}=packet;
 check(digest===await hash(body),'checksum');
 return rows;
}
export function replyText(packet){
 return 'BTF-R1.'+packText(JSON.stringify(packet));
}
export function readPacket(text){
 check(typeof text==='string'&&text.length<=1600000);
 const t=text.trim();
 return JSON.parse(t.startsWith('BTF-R1.')?unpackText(t.slice(7).replace(/\s/g,'')):t);
}
// A keyed CSV is for spreadsheet entry. The blank sheet contains only
// generated identifiers, positive numbers and the sheet key. No user text.
export async function blankSheet(plan){
 const p=await checkPlan(plan);
 return '\uFEFF'+csvHeader+'\r\n'+p.slots.map(r=>[r.id,r.length,'','','',p.revision,'BTF-'+p.key].join(',')).join('\r\n')+'\r\n';
}
// Spreadsheet programs can quote every column and drop or add decimal zeros.
// Compare lengths as exact decimal strings, then restore the plan's spelling.
function decimal(value){
 if(!/^\d+(?:\.\d+)?$/.test(value))return null;
 const [whole,fraction='']=value.split('.');
 return whole.replace(/^0+(?=\d)/,'')+'.'+fraction.replace(/0+$/,'');
}
function keyCell(raw){
 check(/^(?:"[^"]+"|[^"]+)$/.test(raw),'format');
 return raw.startsWith('"')?raw.slice(1,-1):raw;
}
export async function importSheet(plan,text){
 plan=await checkPlan(plan);
 check(typeof text==='string'&&text.length<=700000);
 const [names,...lines]=text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').split('\n');
 while(lines.at(-1)==='')lines.pop();
 const fields=names.split(','),columns=csvHeader.split(',');
 check(fields.length===columns.length&&columns.every((k,i)=>fields[i]===k||fields[i]==='"'+k+'"')&&lines.length&&lines.length<=500,'header');
 const rows=[],seen=new Set(),sizes=new Map(plan.slots.map(r=>[r.id,r.length]));
 for(const line of lines){
   const last=line.lastIndexOf(','),penultimate=line.lastIndexOf(',',last-1);
   check(penultimate>0&&last>penultimate,'format');
   let row;
   try{[row]=readNotes(header+'\n'+line.slice(0,penultimate))}catch{check(false,'format')}
   const revision=keyCell(line.slice(penultimate+1,last)),key=keyCell(line.slice(last+1));
   check(key==='BTF-'+plan.key&&revision===String(plan.revision),'otherPlan');
   check(isId(row.id)&&sizes.has(row.id),'unknown');
   check(!seen.has(row.id),'duplicate',row.id);
   check(decimal(row.length)===decimal(sizes.get(row.id)),'length',row.id);
   row.length=sizes.get(row.id);
   seen.add(row.id);
   if(row.cycles||row.seconds||row.note)rows.push(row);
 }
 return makeReply(plan,rows);
}
export async function parseReply(plan,text){
 check(typeof text==='string');
 const fromCSV=/^\uFEFF?(?:id|"id")[,;\t]/.test(text);
 const packet=fromCSV?await importSheet(plan,text):readPacket(text);
 const rows=await receive(plan,packet);
 return {rows,packet,fromCSV};
}
