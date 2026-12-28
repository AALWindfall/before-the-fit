// Offline companion path. A CSV import never fabricates a Spark response.
// Use the same five-column reader and numeric checks as the captured workflow.
import {readNotes} from '../records.mjs';
import {positive} from '../audit.mjs';
import {sha,assertThat,canonical} from './review.mjs';
export const header='id,length_mm,cycles,seconds,note';
export const template=()=>header+'\r\n'+['N01','N02','N03','N04','N05','N06'].map(id=>id+',,,,').join('\r\n')+'\r\n';
export const capacity=desk=>Math.min(100,Math.floor(4000/desk.rows.length));
export async function manualDesk(bytes){
  assertThat(bytes instanceof Uint8Array&&bytes.length<=1500000,'Maximum CSV size is 1.5 MB.');
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r\n/g,'\n');
  const rows=readNotes(text).map(r=>{
    const mm=positive(r.length),n=positive(r.cycles),sec=positive(r.seconds);
    const block=[!mm&&'length',(!n||!Number.isSafeInteger(n))&&'cycles',!sec&&'time'].filter(Boolean).join(', ');
    return {...r,mm,n,sec,block,t2:block?null:(sec/n)**2,state:'manual',copy:false,
      quote:null,reason:block?'check '+block:'manual',candidate:false,propose:false,response:null};
  });
  const packet={demo:false,manual:true,csv:await sha(bytes),rows};
  return {...packet,source:await sha(canonical(packet))};
}
export function repeatRows(data,result){
  const reserved=new Set(data.rows.map(x=>x.id.toUpperCase()));
  let serial=0;
  return result.lengths.flatMap(g=>Array.from({length:g.gap},()=>{
    let id;
    do{id='R'+String(++serial).padStart(3,'0')}while(reserved.has(id));
    reserved.add(id);
    return {id,mm:g.mm};
  }));
}
function decimal(n){
  // Original inputs are decimal literals. Keep small lengths re-importable.
  const x=String(n);
  if(!x.includes('e-'))return x;
  const [a,e]=x.split('e-');
  return '0.'+'0'.repeat(Number(e)-1)+a.replace('.','');
}
export function repeatCsv(rows){
  assertThat(rows.length>=1&&rows.length<=500,'Use a separate CSV per 500 runs.');
  // Never copy arbitrary notes, old elapsed times, or assumed counts into a new run.
  const body=rows.map(({id,mm})=>{
    assertThat(/^R[0-9]+$/.test(id)&&Number.isFinite(mm)&&mm>0);
    return id+','+decimal(mm)+',,,';
  });
  return header+'\r\n'+body.join('\r\n')+'\r\n';
}
