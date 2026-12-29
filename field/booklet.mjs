import {zipSync,unzipSync,strFromU8,strToU8} from 'fflate';
import {archiveCycles} from './camera/identity.mjs';
import {partsOf,cell} from '../pack.mjs';
import {letters} from '../plan.mjs';
import {fit,planFormulas} from './precision.mjs';
import {verifyLedger,assertThat} from './review.mjs';

// Keep the original proposal as evidence. Only affirmative choices in I count.
export function viewForBook(data,revision) {
  const decisions=new Map(revision.draft.items.filter(x=>x.choice==='use'||x.choice==='hold').map(x=>[x.id,x.choice]));
  // The K formula uses COUNT. Keep invalid cycle counts as original text so
  // recalculation cannot promote a blocked, imprecise integer into the fit.
  const rows=data.rows.map(r=>({...r,n:Number.isSafeInteger(r.n)?r.n:null,propose:false,reason:r.block?r.reason:data.manual?'manual':r.appeal?'Second opinion':r.reason}));
  const all=fit(rows,()=>true),proposed=fit(rows,r=>decisions.get(r.id)==='use');
  return {rows,all,proposed,demo:data.demo,lock:{locked:{'trials.csv':data.csv}},decisions,target:revision.draft.target,selection:'checked'};
}
const sheets='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
function addTable(parts,number,title,widths,rows){
  const relId='RField'+number,pathname='xl/worksheets/sheet'+number+'.xml';
  function append(file,tag,xml){
    const source=strFromU8(parts[file]);
    assertThat(source.includes('</'+tag+'>'),'Missing container');
    parts[file]=strToU8(source.replace('</'+tag+'>',xml+'</'+tag+'>'));
  }
  append('xl/workbook.xml','sheets','<sheet name="'+title+'" sheetId="'+number+'" r:id="'+relId+'" xmlns:r="'+rel+'" />');
  append('xl/_rels/workbook.xml.rels','Relationships','<Relationship Type="'+rel+'/worksheet" Target="/'+pathname+'" Id="'+relId+'" />');
  append('[Content_Types].xml','Types','<Override PartName="/'+pathname+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml" />');
  const cols=widths.map((v,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+v+'" customWidth="1" />').join('');
  const body=rows.map((line,i)=>{
    const values=widths.map((w,j)=>cell(line[j],letters[j]+(i+1),!i?17:typeof line[j]==='number'?(i%2?8:2):(i%2?32:33))).join('');
    const lines=Math.max(1,...line.map((v,j)=>Math.ceil(String(v??'').replace(/[^\x00-\xff]/g,'..').length/Math.max(6,widths[j]-4))));
    const height=i?Math.min(390,Math.max(31,17*lines+12)):32;
    return '<row r="'+(i+1)+'" ht="'+height+'" customHeight="1">'+values+'</row>';
  }).join('');
  parts[pathname]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="'+sheets+'">'+
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
    '<cols>'+cols+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+letters[widths.length-1]+rows.length+'"/></worksheet>');
}
export function makeParts(layout,data,history,measures){
  const snap=history.at(-1);
  const view=viewForBook(data,snap);
  const parts=partsOf(layout,view);
  // Patch only the fit cells in this copy. Reuse the writer's escaping, style
  // and cached-value types. The original two-sheet writer stays untouched.
  const planKey='xl/worksheets/sheet1.xml';
  let planXml=strFromU8(parts[planKey]);
  const end=11+Math.max(1,view.all.groups.length);
  for(const [row,stats] of [[8,view.all],[9,view.proposed]]){
    const formulas=planFormulas(row,end);
    for(const [column,metric] of [['D','slope'],['E','intercept'],['F','g']]){
      const ref=column+row;
      const pattern=new RegExp('<c r="'+ref+'" s="(\\d+)" t="(?:n|str)"><f>[^<]*</f><v>[^<]*</v></c>');
      assertThat(pattern.test(planXml),'Missing Plan formula '+ref);
      planXml=planXml.replace(pattern,(_,style)=>cell({formula:formulas[metric],cache:stats[metric]??''},ref,style));
    }
  }
  parts[planKey]=strToU8(planXml);
  // Apply the desk palette to the template copy, leaving its style IDs intact.
  const palette={'FF066654':'FF2748B7','FFDDF1EB':'FFE3EBFF','FF182E46':'FF182342',
    'FF234F86':'FF2748B7','FF354D66':'FF3F4A6D','FFF1F5FA':'FFF2F5FF'};
  parts['xl/styles.xml']=strToU8(strFromU8(parts['xl/styles.xml']).replace(/rgb="([0-9A-F]{8})"/g,
    (original,key)=>palette[key]?'rgb="'+palette[key]+'"':original));
  // Adapt captions without changing the locked original sheet writer or the
  // formula layout. Anchor updates to cells so a note cannot change the labels.
  function label(sheet,ref,text){
    const key='xl/worksheets/sheet'+sheet+'.xml';
    const source=strFromU8(parts[key]);
    const pattern=new RegExp('(<c r="'+ref+'" [^>]+><is><t[^>]*>)[^<]*(</t>)');
    assertThat(pattern.test(source),'Missing sheet caption '+ref);
    parts[key]=strToU8(source.replace(pattern,(_,a,b)=>a+text+b));
  }
  const demo=snap.result.examples;
  const manual=snap.draft.items.filter(x=>['hold','use'].includes(x.choice)&&x.reason!=='example').length;
  label(1,'A3','V'+snap.revision+' | '+(demo?demo+' demo choices + ':'')+manual+' manual. Only Use in Trials I counts. Open rows stay out.');
  if(archiveCycles(data)){
    label(1,'A3','V'+snap.revision+' | Timing study only. Nominal lengths. Archive amplitudes exceed 5°. See Trials E.');
    label(1,'A'+(16+snap.result.lengths.length),'Illustrative g only. Angles exceed 5°. Nominal lengths from file names. de Souza (2025), Zenodo 15569631, CC BY 4.0.');
  }
  label(1,'C5','Excluded');
  label(1,'E5','Decisions');
  label(1,'A'+(12+Math.max(1,snap.result.lengths.length)+1),'Edits affect the working fit. Review log and Revisions are snapshots. Re-export to seal changes.');
  label(2,'E2','Source   CSV SHA-256     /     '+data.csv.slice(0,12));
  label(2,'E3',data.returned?'Repeats from V'+data.returned.revision+' / '+data.returned.seal.slice(0,12)+' · '+(data.returned.mode==='practice'?'simulated':'entered by hand')+'. No new Spark calls.':data.manual?'Manual review only. No model called. I = Use to include.':'I = Use to include. See Review log for manual vs demo choices.');
  const log=[['Version','ID','Choice','Basis','Initial Spark','First quote','Alternate quote','Suggestion','Request SHA-256','Decision SHA-256']];
  for(const r of history)r.draft.items.forEach((x,i)=>{
    const row=data.rows[i];
    log.push([r.revision,x.id,x.choice,x.reason,row.state,row.quote,row.altQuote||null,
      (data.manual||row.state==='manual')?null:row.candidate?'check to use':'hold',row.response?.request??null,r.seal]);
  });
  addTable(parts,3,'Review log',[12,17,15,20,18,46,46,21,41,41],log);
  const notes=[
    ['Revision','Target','Used','Open','Gap','g (m/s²)','Decision SHA-256','Previous','Source SHA-256'],
    ...history.map(r=>[r.revision,r.draft.target,r.result.accepted,r.result.open,r.result.gap,r.result.g,r.seal,r.parent||'First',r.source])
  ];
  addTable(parts,4,'Revisions',[14,12,12,12,12,20,45,45,45],notes);
  if(measures){
    const requests=[['ID','Synthetic request','Reference','Spark','Copied span','Route','Status','Crossings','Elapsed (s)','Period (s)','Rows at ends','Camera file','Credit']];
    for(const r of measures)requests.push([r.id,r.note,r.answer,r.intent,r.quote,r.routed,r.received.status,r.received.actual,
      r.received.seconds,r.received.period,r.received.lines.join(', ')||null,r.file,'M. P. Moreno de Souza · Zenodo 15569631 · CC BY 4.0 · derived']);
    addTable(parts,5,'Camera',[10,50,14,14,44,14,21,16,18,18,24,46,43],requests);
  }
  return parts;
}
export const compressBook=parts=>zipSync(parts,{level:6,mtime:new Date(2020,0,1)});
export async function encodeReceiptBook(layout,data,history,measures){
  const ledger=await verifyLedger(data,history);
  return compressBook(makeParts(layout,data,ledger,measures));
}
export async function checkReceiptBook(bytes,layout,data,history,measures){
  // Compare the contents of every expected part. This is an export check
  // for our own writer, not an importer for arbitrary OOXML documents.
  assertThat(bytes.length<=15e6,'Oversized workbook');
  const ledger=await verifyLedger(data,history);
  const expected=makeParts(layout,data,ledger,measures);
  const disk=unzipSync(bytes,{filter:f=>{
    assertThat(Object.hasOwn(expected,f.name)&&f.originalSize<=20e6,'Unexpected part or size');
    return true;
  }});
  assertThat(Object.keys(disk).length===Object.keys(expected).length,'Part count');
  for(const [name,part] of Object.entries(expected)){
    const got=disk[name];
    assertThat(got?.length===part.length&&part.every((x,i)=>x===got[i]),'Different export in '+name);
  }
  return {parts:Object.keys(expected).length,rows:data.rows.length,version:ledger.length,seal:ledger.at(-1).seal};
}
