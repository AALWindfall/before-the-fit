// Shared between Node and an entirely local browser replay.
// Choices are sealed before the UI computes any fit. No signing key is involved.
import {fit, receiptPlaces} from './precision.mjs';

export const METHODS = ['use','hold','open','block'];
export const REASONS = ['checked','unclear','interference','timing','count','other','example','incomplete','pending'];
export const STAMP='before-the-fit/receipt-1';
const fixed=x=>x==null?null:Number(x.toFixed(receiptPlaces));
export const clone=x=>JSON.parse(JSON.stringify(x));
export function assertThat(x,message='Receipt differs from the source or its recalculation.'){
  if(!x)throw Error(message);
}
export function canonical(v){
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
}
export async function sha(bytes){
  const buf=typeof bytes==='string'?new TextEncoder().encode(bytes):bytes;
  const result=await globalThis.crypto.subtle.digest('SHA-256',buf);
  return Array.from(new Uint8Array(result),x=>x.toString(16).padStart(2,'0')).join('');
}
export function sampleChoice(r) {
  if(r.block) return {id:r.id,choice:'block',reason:'incomplete'};
  if(['B3','F3'].includes(r.id)) return {id:r.id,choice:'open',reason:'pending'};
  return {id:r.id,choice:r.propose?'use':'hold',reason:'example'};
}
export const blankChoice=r=>({id:r.id,choice:r.block?'block':'open',reason:r.block?'incomplete':'pending'});
export function start(dataset,demo=dataset.demo,target=3){
  assertThat(!demo||dataset.demo,'Example unavailable for private rows.');
  return {target,items:dataset.rows.map(demo?sampleChoice:blankChoice)};
}
export function assign(draft,id,choice,reason=choice==='use'?'checked':choice==='hold'?'unclear':'pending'){
  const index=draft.items.findIndex(x=>x.id===id);
  assertThat(index>=0&&draft.items[index].choice!=='block','A missing measurement stays blocked.');
  assertThat(['use','hold','open'].includes(choice),'Unrecognized decision');
  const copy=clone(draft);
  copy.items[index]={id,choice,reason};
  return copy;
}
export function checkDraft(data,draft){
  assertThat(Number.isInteger(draft.target)&&draft.target>=1&&draft.target<=10,'Use a target from 1 to 10.');
  assertThat(Object.keys(draft).sort().join(',')==='items,target');
  assertThat(Array.isArray(draft.items)&&draft.items.length===data.rows.length);
  data.rows.forEach((r,i)=>{
    const d=draft.items[i];
    assertThat(d&&Object.keys(d).sort().join(',')==='choice,id,reason'&&d.id===r.id);
    assertThat(METHODS.includes(d.choice)&&REASONS.includes(d.reason));
    if(r.block)assertThat(d.choice==='block'&&d.reason==='incomplete');
    else if(d.reason==='example')assertThat(data.demo&&d.choice===sampleChoice(r).choice&&sampleChoice(r).reason==='example');
    else if(d.choice==='use')assertThat(d.reason==='checked');
    else if(d.choice==='hold')assertThat(['unclear','interference','timing','count','other'].includes(d.reason));
    else assertThat(d.choice==='open'&&d.reason==='pending');
  });
}
export function plan(data,draft) {
  checkDraft(data,draft);
  const bins=new Map(),missing=[];
  for(const [i,r] of data.rows.entries()){
    if(!r.mm){missing.push(r.id);continue}
    if(!bins.has(r.mm))bins.set(r.mm,{mm:r.mm,use:[],hold:[],open:[],block:[]});
    bins.get(r.mm)[draft.items[i].choice].push(r.id);
  }
  const lengths=Array.from(bins.values()).sort((a,b)=>a.mm-b.mm).map(b=>({...b,
    gap:Math.max(0,draft.target-b.use.length),low:Math.max(0,draft.target-b.use.length-b.open.length)}));
  const sum=key=>lengths.reduce((s,b)=>s+b[key],0);
  return {lengths,missing,gap:sum('gap'),low:sum('low'),
    open:draft.items.filter(x=>x.choice==='open').length,
    accepted:draft.items.filter(x=>x.choice==='use').length,
    examples:draft.items.filter(x=>x.reason==='example').length};
}
export function calculate(dataset,draft) {
  const p=plan(dataset,draft);
  const included=new Set(draft.items.filter(x=>x.choice==='use').map(x=>x.id));
  const f=fit(dataset.rows,r=>included.has(r.id));
  return {...p,slope:fixed(f.slope),intercept:fixed(f.intercept),g:fixed(f.g),k:f.k,
    points:f.groups.map(b=>({mm:b.mm,n:b.n,meanT2:fixed(b.y)}))};
}
export async function seal(data,history,draft){
  checkDraft(data,draft);
  const prior=history.at(-1);
  assertThat(!prior||prior.source===data.source);
  const decision={schema:STAMP,source:data.source,revision:history.length+1,parent:prior?.seal||null,draft:clone(draft)};
  const stamp=await sha(canonical(decision));
  return {...decision,seal:stamp,result:calculate(data,decision.draft)};
}
export async function verifyLedger(dataset,history) {
  assertThat(Array.isArray(history)&&history.length>=1&&history.length<=100,'Expected 1 to 100 revisions.');
  const replay=[];
  for(const supplied of history){
    assertThat(supplied&&supplied.source===dataset.source,'This ledger belongs to another source.');
    const computed=await seal(dataset,replay,supplied.draft);
    assertThat(canonical(supplied)===canonical(computed),'Revision '+(replay.length+1)+' differs from the local replay.');
    replay.push(computed);
  }
  return replay;
}
export function exampleDraft(dataset,b3='use',f3='hold') {
  assertThat(dataset.demo);
  return assign(assign(start(dataset),'B3',b3),'F3',f3);
}
export function flipTest(data){
  const standard=9.80665,base=exampleDraft(data),value=calculate(data,base);
  const changes=[];
  for(const x of base.items) {
    if(x.choice==='block')continue;
    const change=x.choice==='use'?'hold':'use';
    const out=calculate(data,assign(base,x.id,change));
    changes.push({id:x.id,change,g:out.g,gap:out.gap,closer:Math.abs(out.g-standard)<Math.abs(value.g-standard)});
  }
  return {base:value,changes,standard};
}
