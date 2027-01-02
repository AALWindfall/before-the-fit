// A return creates a second source. Its V1 is anchored to a verified version
// of the original notebook. Neither a parent decision nor a model reply is edited.
import {positive} from '../audit.mjs';
import {readNotes} from '../records.mjs';
import {capacity,header,manualDesk,repeatRows,repeatCsv} from './bench.mjs';
import {canonical,clone,seal,sha,verifyLedger} from './review.mjs';

export const RETURN_SCHEMA='before-the-fit/return-1';
const fields=['id','length','cycles','seconds','note'];
const errors={
  source:'Open the original notebook in the same mode first.',
  capacity:'The source and repeat sheet must fit in 500 rows.',
  empty:'Enter at least one complete repeat.',
  practice:'Simulated readings belong to the teaching example only.',
  plan:'Repeat IDs, order and lengths must match the original sheet.',
  cycles:'Enter a positive whole number of complete cycles.',
  seconds:'Enter positive elapsed seconds using a decimal point.',
  note:'Use a single line of up to 240 characters for the note.',
  decision:'Choose Keep or Hold separately for each entered repeat.',
  receipt:'The return record does not match its source and recalculation.'
};
function requireValue(ok,code,id=''){
  if(!ok)throw Object.assign(new Error((id?id+' · ':'')+errors[code]),{code,id});
}
function shape(obj,keys){
  return !!obj&&typeof obj==='object'&&!Array.isArray(obj)&&
    Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
}

// Derive the exact same identifiers and decimal spelling as the paper/CSV
// workflow. Imported IDs are always reserved, even with a different case.
export function returnPlan(data,snapshot){
  requireValue(snapshot?.source===data.source&&!data.returned,'source');
  requireValue(snapshot.result.gap>0,'empty');
  requireValue(data.rows.length+snapshot.result.gap<=500,'capacity');
  const slots=repeatRows(data,snapshot.result);
  return readNotes(repeatCsv(slots).replace(/\r\n/g,'\n'));
}

export function canPractice(data,snapshot){
  return !!data.demo&&!data.manual&&!data.returned&&data.rows.length===30&&
    snapshot?.source===data.source&&snapshot.draft.target===3&&snapshot.result.examples===26&&
    snapshot.draft.items.some(x=>x.id==='F3'&&x.choice==='hold')&&
    snapshot.draft.items.some(x=>x.id==='B3'&&x.choice==='use')&&
    snapshot.result.gap===3&&returnPlan(data,snapshot).map(r=>r.length).join(',')==='450,750,850';
}
export function practiceReadings(data,snapshot){
  requireValue(canPractice(data,snapshot),'practice');
  const times=['26.93','34.74','36.98'];
  const notes=['Simulated repeat · No contact / 模拟补测 · 未触架',
    'Simulated repeat · Count verified / 模拟补测 · 计数已复核',
    'Simulated repeat · Start and stop in the same direction / 模拟补测 · 同向启停'];
  return returnPlan(data,snapshot).map((r,i)=>({...r,cycles:'20',seconds:times[i],note:notes[i]}));
}

function numeric(x){
  if(x.length>20)return null;
  try{return positive(x)}catch{return null}
}
export function validateRows(slots,rows){
  requireValue(Array.isArray(rows)&&rows.length>0&&rows.length<=slots.length,'empty');
  let last=-1;
  for(const row of rows){
    requireValue(shape(row,fields)&&fields.every(k=>typeof row[k]==='string'),'plan');
    const i=slots.findIndex(r=>r.id===row.id);
    requireValue(i>last&&row.length===slots[i].length,'plan');
    last=i;
    requireValue(Number.isSafeInteger(numeric(row.cycles)),'cycles',row.id);
    requireValue(numeric(row.seconds)!==null,'seconds',row.id);
    requireValue(row.note.length<=240&&!/[\u0000-\u001f\uD800-\uDFFF\uFFFE\uFFFF]/u.test(row.note),'note',row.id);
  }
}

// The normalized CSV is strictly an in-memory input to the existing reader.
// No user-controlled cell is exported to CSV. The XLSX writer uses inlineStr.
function joinedBytes(rows){
  const quote=value=>/[",]/.test(value)?'"'+value.replaceAll('"','""')+'"':value;
  const lines=rows.map(r=>fields.map(k=>quote(r[k])).join(','));
  return new TextEncoder().encode([header,...lines,''].join('\r\n'));
}
async function verifySource(data,history){
  requireValue(!data.returned&&Array.isArray(history)&&history.length<=capacity(data),'source');
  const {source,...packet}=data;
  // The two sources use different fingerprints by construction. Retain the
  // original CSV byte digest, including a BOM or different line endings.
  const normalized=data.manual?canonical(packet):JSON.stringify(packet);
  requireValue(source===await sha(normalized),'source');
  return verifyLedger(data,history);
}
export async function previewReturn(data,history,readings,mode='manual'){
  const prior=await verifySource(data,history),base=prior.at(-1);
  const slots=returnPlan(data,base);
  validateRows(slots,readings);
  requireValue(mode==='manual'||mode==='practice','receipt');
  if(mode==='practice')requireValue(canonical(readings)===canonical(practiceReadings(data,base)),'practice');
  const fresh=clone(readings);
  const parsed=await manualDesk(joinedBytes([...data.rows,...fresh]));
  const added=parsed.rows.slice(data.rows.length);
  requireValue(added.every(row=>!row.block&&row.state==='manual'&&!row.response),'plan');
  const returned={source:data.source,csv:data.csv,revision:base.revision,seal:base.seal,mode};
  const csv=parsed.csv;
  const source=await sha(canonical({schema:RETURN_SCHEMA,returned,csv}));
  const combined={demo:data.demo,manual:!!data.manual,returned,csv,source,rows:[...clone(data.rows),...added]};
  return {data:combined,history:prior,readings:fresh};
}

// A blank slot is omitted and stays a gap. Every entered row needs an
// explicit choice. Filtering is by ID and sheet order, never by elapsed time.
async function finish(preview,choices){
  const {data,history,readings}=preview,base=history.at(-1);
  requireValue(Array.isArray(choices)&&choices.length===readings.length,'decision');
  const draft=clone(base.draft);
  for(const [i,r] of readings.entries()){
    const c=choices[i];
    requireValue(shape(c,['id','choice'])&&c.id===r.id&&['use','hold'].includes(c.choice),'decision',r.id);
    draft.items.push({id:r.id,choice:c.choice,reason:c.choice==='use'?'checked':'unclear'});
  }
  const ledger=[await seal(data,[],draft)];
  const receipt={schema:RETURN_SCHEMA,parent:clone(data.returned),history,readings,combinedCsv:data.csv,ledger};
  return {data,ledger,receipt};
}
export async function sealReturn(data,history,readings,choices,mode='manual'){
  return finish(await previewReturn(data,history,readings,mode),choices);
}

export async function verifyReturn(data,receipt){
  requireValue(receipt?.schema===RETURN_SCHEMA&&Array.isArray(receipt.ledger)&&receipt.ledger.length===1,'receipt');
  requireValue(receipt.parent?.source===data.source&&receipt.parent.csv===data.csv,'source');
  const preview=await previewReturn(data,receipt.history,receipt.readings,receipt.parent.mode);
  const [saved]=await verifyLedger(preview.data,receipt.ledger);
  // A re-sealed child by itself cannot establish that inherited choices and
  // target stayed unchanged. Rebuild those exclusively from the parent.
  const decisions=saved.draft.items.slice(data.rows.length).map(({id,choice})=>({id,choice}));
  const actual=await finish(preview,decisions);
  requireValue(canonical(actual.receipt)===canonical(receipt),'receipt');
  return actual;
}
