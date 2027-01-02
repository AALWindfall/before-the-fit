// The example will only appear for the exact matching plan, reply and ordered IDs.
import {pack,tr,esc,button,icon,code,noteType,href,repo,$} from './base.mjs';
import {readCards} from '../relay/spark/cards.mjs';

function selected(sheet){
 const cards=sheet.sparkCards||pack.replySpark;
 if(!sheet.packet||cards.plan!==sheet.ticket.key||cards.reply!==sheet.packet.digest||
    cards.rows.length!==sheet.rows.length||!cards.rows.every((x,i)=>x.id===sheet.rows[i].id))return null;
 return cards;
}
const clarifyName=label=>label==='待问'?tr('Ask','待问'):label==='明确'?tr('Clear','明确'):noteType('invalid');
export function sparkLine(sheet,row){
 const cards=selected(sheet);
 const v=cards?.rows.find(r=>r.id===row.id);
 if(!v?.first||!v.clarify||!row.note.trim())return '';
 const answer=(q,a,label)=>{
  const quote=a.copied&&a.quote&&row.note.includes(a.quote)?'“'+esc(a.quote)+'”':tr('No verbatim excerpt','无可核对的原文摘录');
  return `<div><span>${q} <b>${label}</b> · ${esc(a.ms)} ms</span><p>${quote}</p></div>`;
 };
 const first=noteType(v.first.label),again=clarifyName(v.clarify.label);
 const summary=(a,name)=>a.copied&&a.quote&&row.note.includes(a.quote)?name:tr('Check quote','引文待核');
 return `<details class="sparkLine"><summary>${icon('spark',14)} Spark · ${summary(v.first,first)} <span>/</span> ${summary(v.clarify,again)} <small>${tr('View excerpts','看原文')}</small></summary>
  <div class="sparkReadings">
    ${answer(tr('Incident this run?','这次有异常吗？'),v.first,first)}
    ${answer(tr('Need to ask?','还要追问吗？'),v.clarify,again)}
  </div></details>`;
}
export function reviewSpark(sheet){
 const visible=selected(sheet);
 const noted=sheet.rows.some(r=>r.note.trim());
 const lead=!noted?tr('No notes to read. Spark skips empty notes.','没有补测备注。星火跳过空白备注。'):
   sheet.sparkCards?tr('Local capture opened. Check the excerpts against the notes.','已打开本机推理记录，请逐条对照原备注。'):
   visible?tr('Two questions per note · recorded local Spark replies','每条备注两问 · 星火本机实跑回放'):
   tr('Optional · use local Spark on the notes','选做 · 用本机星火复核备注');
 return `<details class="replyModel" id="replyModel">
   <summary>${lead}</summary>
   <p class="micro">${noted?tr('One prompt checks incidents, the other asks whether to clarify. Blank notes are skipped. You decide which trials enter the fit. The page never calls a model.','两次提问分别检查本次异常和是否需要追问。空白备注跳过。取舍由你决定，网页不会调用模型。'):tr('Save your files here if you need a copy.','可在这里保存原始文件。')}</p>
   <div class="buttonrow">${button('return-ticket',icon('down',14)+'Plan.json','link')}
   ${button('return-save-reply',icon('down',14)+'Reply.json','link')}
   ${noted?button('return-spark',icon('up',14)+tr('Open local capture','导入星火记录'),'link'):''}</div>
   ${noted?`<p class="micro">${tr('From the project root with Spark installed locally','本机配置好星火后，在项目根目录运行')}</p>${code('node field/relay/spark/run.mjs Plan.json Reply.json fresh.json')}
   ${href(repo+'/tree/main/field/relay/spark',tr('Instructions and raw responses','运行方法与原始回答'))}`:''}
 </details>`;
}
export function loadSpark(sheet,run,showPreview){
 const marker=$('#replyModel'),input=document.createElement('input');
 input.type='file';input.accept='.json,application/json';
 const active=()=>$('#drawer').open&&marker===$('#replyModel');
 input.onchange=()=>run(async()=>{
   const file=input.files?.[0];
   if(!file||!active())return;
   let data;
   try{
    if(file.size>20000000)throw Error('Too large');
    const raw=new TextDecoder('utf8',{fatal:true}).decode(await file.arrayBuffer());
    data=await readCards(sheet.ticket,sheet.packet,JSON.parse(raw));
   }catch{if(active())throw {code:'spark'};return}
   if(!active())return;
   sheet.sparkCards=data;
   showPreview();
   const line=$('.sparkLine');if(line)line.open=true;
 });
 input.click();
}
