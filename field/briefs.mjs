import {ask} from './local-router.mjs';
import {SHORT,ANCHOR,DAMPED,LONG1,LONG2,observe} from './trace.mjs';

// Fictional instructions written for the demo, not part of the Zenodo archive.
export const briefs=[
  [SHORT,'这次请核对开头二十个完整周期。','twenty'],
  [SHORT,'只查前十个来回。','ten'],
  [SHORT,'同一组：我说的是前二十个周期，不是十个。','twenty'],
  [SHORT,'按十个整周期核对，表头印的二十是旧模板。','ten'],
  [SHORT,'十个还是二十个？等老师答复再取。','ask'],
  [SHORT,'有人说这是二十次，请把头十个完整往返的时间给我。','ten'],
  [ANCHOR,'先取二十个整周期。范围限这段的前六十秒。','twenty'],
  [ANCHOR,'之前想取十个，现在换成前20个完整周期。','twenty'],
  [LONG1,'先别处理，数量还没定。','ask'],
  [LONG2,'取开头10个周期，用实测时间。','ten'],
  [DAMPED,'截到300秒之后，取最前面的十个周期。','ten'],
  [DAMPED,'只问是不是还有信号，没说取几个周期。','ask'],
].map(([file,note,answer],i)=>({id:'T'+String(i+1).padStart(2,'0'),file,note,answer,
  from:file===DAMPED?300:0,to:file===ANCHOR?60:null}));
export const prompt=[
  '你在物理实验课读取一张核对单。只判对方最后要求检查的完整周期个数，不处理文件，不算数值。',
  'ten = 查前十个周期，twenty = 查前二十个周期，ask = 没定、没说、取消或其他数量。时间、序号、旧的或被否定的要求不算。',
  '输出 JSON。先摘录最终要求的原文，逐字连续照抄，再给意图。不要回复表格。',
  '要开头十个往返，别用旧的20。 → {"quote":"开头十个往返","intent":"ten"}',
  '改取二十个完整来回。 → {"quote":"改取二十个完整来回","intent":"twenty"}',
  '十个还是二十个没商量好。 → {"quote":"没商量好","intent":"ask"}'
].join('\n');
export const task=note=>ask(prompt,note,{quote:{type:'string'},intent:{type:'string',enum:['ten','twenty','ask']}},'span');
export const numbers=s=>[...s.matchAll(/(?<![一二三四五六七八九十百千万])(?:二十|十)(?![一二三四五六七八九十百千万])|(?<![0-9])(?:10|20)(?![0-9])/gu)].map(m=>({value:['20','二十'].includes(m[0])?'twenty':'ten',at:m.index,end:m.index+m[0].length}));
export function inspectRequest(note,row){
  let p;try{p=JSON.parse(row.raw)}catch{}
  const valid=!!(row.finish==='stop'&&p&&Object.keys(p).length===2&&typeof p.quote==='string'&&p.quote.trim()&&note.includes(p.quote)&&['ten','twenty','ask'].includes(p.intent));
  const intent=valid?p.intent:'invalid';
  const candidates=numbers(note);
  const evidence=valid&&candidates.some(m=>m.value===intent&&m.at>=note.indexOf(p.quote)&&m.end<=note.indexOf(p.quote)+p.quote.length);
  const ambiguous=new Set(candidates.map(m=>m.value)).size!==1;
  const hesitation=/待定|[?？]|还没|没定|[先暂]别|没说|不要|不取|取消|不足|或者|未定|未确认|再说|等.*答复/u.test(note);
  const gate=valid&&intent!=='ask'&&evidence&&!ambiguous&&!hesitation;
  return {valid,intent,quote:valid?p.quote:'',last:candidates.at(-1)?.value??'ask',
    routed:gate?intent:'ask',gate,reason:!valid?'invalid':intent==='ask'?'ask':!evidence?'quote':ambiguous||hesitation?'confirm':'span'};
}
export function answerFromTrace(series,route,win){
  if(route==='ask')return {status:'confirm',amount:null,actual:null,seconds:null,period:null,lines:[]};
  if(!['ten','twenty'].includes(route))throw Error('Unrecognised interval');
  const amount=route==='ten'?10:20;
  const r=observe(series,{from:win.from,to:win.to,cycles:amount});
  return {status:r.eligible?'available':r.warnings[0],amount,actual:r.events.length,
    seconds:r.eligible?Number(r.elapsed.toFixed(9)):null,period:r.eligible?Number(r.period.toFixed(9)):null,
    lines:r.eligible?[r.head.left,r.head.right,r.foot.left,r.foot.right]:[]};
}
