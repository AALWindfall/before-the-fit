// A rehearsal on our own five-sheet example. Never edit a visitor's file.
import {strFromU8,strToU8,zipSync} from 'fflate';
import {assertThat,assign,calculate,sha,verifyLedger} from './review.mjs';
import {makeParts,compressBook,checkReceiptBook} from './booklet.mjs';

const sheet='xl/worksheets/sheet2.xml';
const cells=[['B3','I12','Use','Hold'],['F3','I32','Hold','Use']];
function findChoice(xml,addr){
 const re=new RegExp('(<c r="'+addr+'" [^>]*><is><t[^>]*>)(Use|Hold)(</t>)','g');
 const matches=Array.from(xml.matchAll(re));
 assertThat(matches.length===1,'Expected a single choice in '+addr);
 return matches[0];
}
export async function rehearse(layout,data,camera,history,trace,stage){
 assertThat(data.demo&&['original','changed','restored'].includes(stage));
 const ledger=await verifyLedger(data,history);
 assertThat(ledger.length===1);
 const parts=makeParts(layout,data,ledger,camera);
 let xml=strFromU8(parts[sheet]);
 const changed=stage==='changed',index=stage==='original'?0:changed?1:2;
 const run=trace.runs[index],result=run.result;
 if(changed){
  for(const [,addr,left,right] of cells){
   const [all,start,choice,end]=findChoice(xml,addr);
   assertThat(choice===left);
   xml=xml.replace(all,()=>start+right+end);
  }
  parts[sheet]=strToU8(xml);
 }
 // Match the two actual local writers, including the Python test fixture's ZIP metadata.
 const bytes=changed?zipSync(parts,{level:0,mtime:new Date(2020,0,1),os:0,attrs:32}):compressBook(parts);
 const digest=await sha(bytes);
 const recorded=run.receipt.inputs.find(x=>x.path==='Before-the-Fit.xlsx')?.sha256;
 assertThat(digest===recorded,'Rebuilt file differs from the captured Harness input.');
 let rejected='';
 try{await checkReceiptBook(bytes,layout,data,ledger,camera)}
 catch(e){if(!changed||!e.message.includes(sheet))throw e;rejected=e.message}
 assertThat(!!rejected===changed&&result.matchesSeal===!changed);
 const reads=cells.map(([id,addr])=>({id,addr,value:findChoice(xml,addr)[2]}));
 let draft=ledger[0].draft;
 for(const x of reads)draft=assign(draft,x.id,x.value==='Use'?'use':'hold');
 const calculated=calculate(data,draft);
 const lengths=calculated.lengths.flatMap(b=>Array(b.gap).fill(b.mm));
 const expected=result.fromColumnI;
 assertThat(expected.g===calculated.g&&expected.used===calculated.accepted&&expected.repeats===calculated.gap);
 assertThat(JSON.stringify(lengths)===JSON.stringify(expected.repeatMm));
 return {stage,digest,reads,lengths,g:calculated.g,accepted:calculated.accepted,blocked:!!rejected,error:rejected,bytes:bytes.length};
}
