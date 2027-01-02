// A separate, local sheet. Never select a new desk or replace the current
// review. Reopening the same version in this tab restores its unfinished form.
import {desk,lesson,state as s,pack,tr,esc,number,button,icon,modal,download,saveJSON,choiceWord,say} from './base.mjs';
import {returnPlan,canPractice,practiceReadings,previewReturn,sealReturn,verifyReturn} from '../return.mjs';
import {checkReceiptBook,encodeReceiptBook} from '../booklet.mjs';
import {sha,canonical} from '../review.mjs';
import {issuePlan,receive} from '../relay/link.mjs';
import {shareSheet,inbox,copyLink,saveSheet,chooseReturn,readCode,transferWarning,exchangeButtons} from './transfer.mjs';
import trainingReply from '../relay/example/Reply.json';
import {reviewSpark,loadSpark,sparkLine} from './reply-spark.mjs';
import {archiveCycles} from '../camera/identity.mjs';

const sheets=new WeakMap(),inbound=new WeakMap();
const inDemo=()=>s.view==='relay';
const sourceNow=()=>inDemo()?lesson:desk;
const parentNow=()=>inDemo()?pack.decisions.at(-1):s.history[s.revision];
let current;
const el=id=>document.getElementById(id);
const warning=()=>'<div id="returnWarning" role="alert" class="returnWarning" hidden></div>';
const marked=()=>tr('Simulated repeats · practice only','模拟补测 · 仅供演练');
const V=snap=>'V'+snap.revision+' · '+snap.seal.slice(0,12);
const title=snap=>tr('Enter repeats','补测回填')+' · V'+snap.revision;
const label=r=>`<div class="returnLabel"><b>${esc(r.id)}</b><span>${esc(r.length)} mm</span></div>`;
const badge=sheet=>sheet.mode==='practice'?marked():sheet.packet?(sheet.source.demo?tr('Practice notebook · partner reply','演练记录本 · 搭档回单'):tr('Partner return','搭档回单')):sourceNow().demo?tr('Practice notebook · typed entries','演练记录本 · 手工录入'):tr('Local entries · no model call','本机录入 · 未调用模型');
const archiveNotice=()=>archiveCycles(sourceNow())?`<p class="notice warn returnArchive">${tr(
  'Practice only. The recorded peaks exceed 5° and the effective lengths are unverified. Combining public traces with typed readings cannot establish a measured value of g.',
  '仅作算术演练。公开轨迹的角度峰值超过 5°，有效摆长未经核实。将这些轨迹与手工读数放在一起计算，所得 g 不能作为实测结果。'
)}</p>`:'';
const present=(heading,body)=>{
  modal(heading,'<div class="returnPane">'+archiveNotice()+body+'</div>',true);
};
export function returnFiles(){
  return `<h3>${tr('Continue after repeating a run','恢复补测回执')}</h3>
    <p class="micro">${tr('Use the same original notebook. A receipt restores its saved choices and the new readings separately.','请先打开相同的原始记录本。回执会单独恢复原有决定和新增读数。')}</p>
    ${button('return-load',icon('up')+tr('Open repeat receipt · JSON','打开补测回执 · JSON'),'btn light')}${warning()}`;
}
function showError(error){
  const messages={
    source:tr('Open the same original CSV or Spark page first. For a practice receipt, use the original practice notebook.','请先打开相同的原始 CSV 或星火页面。演练回执请使用原演练记录本。'),
    empty:tr('Enter one complete repeat. Leave unused rows entirely blank.','请填完至少一次补测，未测的行请整行留空。'),
    capacity:tr('The original notebook and repeats exceed 500 rows.','原记录与补测超过 500 行。'),
    cycles:tr('Enter a positive whole number of cycles.','请输入正整数个完整周期。'),
    seconds:tr('Enter positive seconds using a decimal point.','请输入大于零的秒数，小数点用英文句点。'),
    note:tr('Keep the note to one line and at most 240 characters.','备注限一行，最多 240 个字符。'),
    decision:tr('Choose Keep or Hold for each reading first.','请先逐条选择采纳或暂缓。'),
    book:tr('Choose the unchanged workbook for this repeat receipt. An Excel resave changes the file.','请选择与这张补测回执配套的原始工作簿。Excel 另存会改变文件。')
  };
  const text=(error.id?error.id+' · ':'')+(messages[error.code]||transferWarning(error.code)||tr('The file or review could not be verified. The original notebook is unchanged.','文件或记录未通过核对。原记录本保持不变。'));
  const box=el('returnWarning');
  if(!box){say(text);return}
  box.hidden=false;box.textContent=text;
  const field=error.id&&el('ret-'+error.id+'-'+error.code);
  if(field){
    const row=field.closest('.returnEntry');
    row.after(box);
    row.scrollIntoView({block:'center'});
    field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby','returnWarning');
    field.focus({preventScroll:true});
  }else{
    el('returnEntries')?.after(box);
    box.scrollIntoView({block:'center'});
  }
}
function clearWarning(){
  const box=el('returnWarning');
  if(box){box.hidden=true;box.textContent=''}
}
async function run(fn){
  if(s.busy)return;
  s.busy=true;
  clearWarning();
  try{await fn()}catch(e){showError(e)}finally{s.busy=false}
}
function start(clear=false){
  const base=parentNow();
  if(!base)return;
  if(clear||!sheets.has(base)){
    sheets.set(base,{...ticketSession(),mode:'manual',phase:'entry'});
  }
  current=sheets.get(base);
  if(current.phase==='result')showResult();
  else if(current.phase==='preview')showPreview();
  else showEntry();
}

const filled=r=>!!(r.cycles||r.seconds||r.note);
function entry(row,i){
  const input=(key,name,keyboard)=>`<label class="${key==='note'?'returnNote':''}">${name}
    <input id="ret-${row.id}-${key}" type="text" inputmode="${keyboard}" autocomplete="off" spellcheck="false"
      data-slot="${i}" data-key="${key}" aria-label="${esc(row.id+' · '+name)}" value="${esc(row[key])}"></label>`;
  return `<div class="returnEntry">${label(row)}
    ${input('cycles',tr('Full cycles','完整周期数'),'numeric')}
    ${input('seconds',tr('Time (s)','总时间 (秒)'),'decimal')}
    ${input('note',tr('Note (optional)','备注（选填）'),'text')}</div>`;
}
function showEntry(){
  const sheet=current,{base,form}=sheet;
  sheet.phase='entry';sheet.mode='manual';
  const simulated=canPractice(sheet.source,base);
  present(title(base),`<div class="returnTop"><strong>${sheet.source.demo?tr('Practice notebook','模拟记录本'):tr('Local notebook','本机记录本')} · ${form.length} ${tr('planned','条待补测')}</strong>
    ${simulated?button('return-practice',tr('Load simulated repeats','载入模拟补测'),'btn light',form.some(filled)?'disabled':''):''}</div>
    <p class="micro">${tr('Use the IDs and lengths on the sheet. Leave unmeasured rows blank. Review new readings before they count.','按补测单上的编号和摆长录入。未测行请留空，核对并采纳后才进入拟合。')}</p>
    ${base.result.open?`<p class="notice warn">${tr('The original review has open decisions. Check them before repeating.','原记录中还有未决定项，补测前请先核对。')}</p>`:''}
    ${exchangeButtons(true)}
    <div class="returnRows" id="returnEntries">${form.map(entry).join('')}</div>
    ${warning()}
    <div class="returnBottom"><span class="micro">${tr('This tab only · no uploads or new model calls','仅本页保留 · 不上传、不调用模型')}</span>
      ${button('return-preview',tr('Review readings','预览并核对')+icon('arrow',15),'btn primary')}</div>`);
  el('returnEntries').addEventListener('input',e=>{
    const {slot,key}=e.target.dataset;
    if(!form[slot]||!['cycles','seconds','note'].includes(key))return;
    form[slot][key]=e.target.value;
    e.target.removeAttribute('aria-invalid');
    e.target.removeAttribute('aria-describedby');
    clearWarning();
    if(simulated)document.querySelector('[data-act="return-practice"]').disabled=form.some(filled);
  });
}
async function preview(simulated){
  const sheet=current;
  if(simulated&&sheet.form.some(filled))return;
  const rows=simulated?practiceReadings(sheet.source,sheet.base):sheet.form.filter(filled);
  const mode=simulated?'practice':'manual';
  const checked=await previewReturn(sheet.source,sheet.history,rows,mode);
  sheet.mode=mode;
  sheet.phase='preview';
  sheet.rows=checked.readings;
  sheet.choices=new Map();
  if(el('drawer').open&&current===sheet&&sheet.base===parentNow())showPreview();
}
function reading(r,preview=false){
  const note=preview&&current.mode==='practice'?r.note.split(' / ')[s.zh?1:0]:r.note;
  return `${label(r)}<div class="returnReading"><strong>${esc(r.cycles)} ${tr('cycles','周期')} · ${esc(r.seconds)} s</strong>
    ${note?`<small>${esc(note)}</small>`:''}</div>`;
}
function showPreview(){
  const {base,rows,form,mode}=current;
  const line=r=>`<div class="returnLine">${reading(r,true)}
      <div class="buttonrow" role="group" aria-label="${r.id}">
        ${button('return-hold:'+r.id,icon('check',15)+choiceWord('hold'),'btn light returnHold','aria-pressed="false"')}
        ${button('return-use:'+r.id,icon('check',15)+choiceWord('use'),'btn light','aria-pressed="false"')}
      </div>${current.packet?sparkLine(current,r):''}</div>`;
  present(tr('Review each repeat','逐条核对补测'),`
    <div class="returnTop"><strong>${badge(current)}</strong><span class="micro">${V(base)}</span></div>
    <p class="micro">${tr('The original choices stay fixed. Only repeats you keep enter the fit.','原有决定保持不变。只有你明确采纳的补测才进入拟合。')}
      ${rows.length<form.length?(form.length-rows.length)+tr(' unfilled.',' 条未填写。'):''}</p>
    ${current.packet?partnerLead(current):''}
    <div class="returnRows">${rows.map(line).join('')}</div>
    ${current.packet?reviewSpark(current):''}
    ${warning()}
    <div class="returnBottom"><span class="micro" id="returnCount" aria-live="polite"></span><div class="modalActions">
      ${current.packet?button('return-inbox',tr('Try another reply','换一份回单'),'link'):button('return-edit',mode==='practice'?tr('Back to blank sheet','返回空白表'):tr('Edit readings','修改读数'),'link')}
      ${button('return-seal',icon('lock',15)+tr('Seal & recalculate','封存并重算'),'btn primary','disabled')}</div></div>`);
  refresh();
}
function refresh(id){
  const {choices,rows}=current;
  for(const row of rows){
    if(id&&row.id!==id)continue;
    for(const k of ['hold','use']){
      const b=document.querySelector('[data-act="return-'+k+':'+row.id+'"]');
      b.setAttribute('aria-pressed',String(choices.get(row.id)===k));
    }
  }
  el('returnCount').textContent=choices.size+' / '+rows.length+tr(' reviewed',' 条已核对');
  document.querySelector('[data-act="return-seal"]').disabled=choices.size!==rows.length;
}
async function commit(){
  const sheet=current;
  if(sheet.choices.size!==sheet.rows.length)return;
  const choices=sheet.rows.map(({id})=>({id,choice:sheet.choices.get(id)}));
  const sealed=await sealReturn(sheet.source,sheet.history,sheet.rows,choices,sheet.mode);
  sheet.result=await verifyReturn(sheet.source,sealed.receipt);
  sheet.phase='result';
  if(sheet.packet&&sheet.base===parentNow())s.render();
  if(el('drawer').open&&current===sheet&&sheet.base===parentNow())showResult();
}

function showResult(){
  const {result,base,restored}=current;
  const {receipt,ledger}=result,snap=ledger[0],r=snap.result,old=base.result;
  const change=key=>old[key]+' → '+r[key];
  const remaining=r.lengths.filter(b=>b.gap).map(b=>b.mm+' mm × '+b.gap);
  const choices=snap.draft.items.slice(current.source.rows.length);
  const stat=(name,value)=>`<div><span>${name}</span><b>${value}</b></div>`;
  present(restored?tr('Repeat receipt verified','补测回执已核对'):tr('Repeats recorded','补测已封存'),`
    <div class="returnTop"><strong>${badge(current)}</strong><span class="micro">${tr('Original','原记录')} ${V(base)}</span></div>
    <div class="returnReport">
      ${stat(tr('Repeats needed','待补测'),change('gap'))}
      ${stat(tr('Runs kept','已采纳'),change('accepted'))}
      ${stat(current.source.demo||archiveCycles(current.source)?tr('Illustrative g (m/s²)','演示 g (m/s²)'):tr('Fitted g (m/s²)','拟合 g (m/s²)'),number(r.g,6))}
    </div>
    ${remaining.length?`<p class="notice">${tr('Still needed','仍需补测')} · ${esc(remaining.join(' · '))}</p>`:''}
    ${r.g===null?`<p class="notice warn">${tr('The fit needs at least three lengths and a numerically resolved positive slope.','拟合至少需要三个有效摆长和数值可分辨的正斜率。')}</p>`:''}
    ${current.packet?'<div class="returnEcho">'+icon('check',16)+' '+tr('Reply checked against sheet ','回单已核对补测单 ')+current.ticket.key.slice(0,8).toUpperCase()+' · '+button('return-save-reply',tr('Save reply','保存原回单'),'link')+button('return-reconsider',tr('Review again','重新核对'),'link')+'</div>':''}
    <div class="returnFiles">
      ${button('return-xlsx',icon('down')+tr('Updated workbook','补测后工作簿'),'btn primary')}
      ${button('return-json',icon('file')+tr('Repeat receipt · JSON','补测回执 · JSON'),'btn light')}
    </div>
    <p class="micro">${tr('Save both before leaving. The receipt includes the new entries and earlier decisions. Reopen it under CSV & files with the same original source.','离开前请保存两份文件。回执含本次读数和原决定历史。下次打开相同的原始记录，在“CSV 与文件”中恢复回执。')}</p>
    ${warning()}
    <div class="returnProof">${button('return-verify',tr('Verify updated workbook','核对补测后工作簿'),'link')}
      <span id="returnCheck" role="status"></span></div>
    <details><summary>${tr('Readings and original review','补测原文与原复核记录')}</summary>
      ${receipt.readings.map((row,i)=>`<div class="returnLine">${reading(row)}<b>${choiceWord(choices[i].choice)}</b></div>`).join('')}
      <p class="micro">${tr('Original source','原始来源')} <span class="mono">${esc(receipt.parent.source)}</span><br>
      ${tr('Original decision','原决定')} <span class="mono">${esc(base.seal)}</span><br>
      ${tr('Combined source','合并来源')} <span class="mono">${esc(snap.source)}</span><br>
      ${tr('New decision','新决定')} <span class="mono">${esc(snap.seal)}</span></p>
      ${button('return-original',tr('Download earlier decision log','下载原决定记录'),'link')}
    </details>
    <div class="returnBottom">${current.packet?button('return-inbox',tr('Another reply','接收另一份'),'link'):restored?'':button('return-another',tr('Start another copy','另填一份'),'link')}
      ${button('close',inDemo()?tr('Back to handoff','返回交接演练'):tr('Back to original notebook','返回原记录本'),'btn light')}</div>`);
}
async function book(saved){
  const {data,ledger}=await verifyReturn(sourceNow(),saved.receipt);
  const bytes=await encodeReceiptBook(pack.layout,data,ledger,null);
  await checkReceiptBook(bytes,pack.layout,data,ledger,null);
  return bytes;
}
function openFile(workbook){
  const input=document.createElement('input'),source=sourceNow(),sheet=current;
  input.type='file';input.accept=workbook?'.xlsx':'.json';
  input.onchange=()=>run(async()=>{
    const file=input.files[0];
    if(!file||source!==sourceNow()||!el('drawer').open)return;
    if(workbook){
      el('returnCheck').textContent='';
      const expected=await book(sheet.result);
      if(file.size!==expected.length||await sha(new Uint8Array(await file.arrayBuffer()))!==await sha(expected))
        throw Object.assign(new Error('Workbook differs'),{code:'book'});
      el('returnCheck').textContent=tr('Matches this repeat receipt.','与本次补测回执一致。');
    }else{
      if(file.size>8e6)throw Error('Oversized repeat receipt');
      const json=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      const result=await verifyReturn(source,json);
      if(!el('drawer').open||source!==sourceNow())return;
      current={source,phase:'result',restored:true,mode:result.receipt.parent.mode,base:result.receipt.history.at(-1),result};
      showResult();
    }
  });
  input.click();
}
function ticketSession(){
  const base=parentNow();
  if(!base)throw {code:'source'};
  const source=sourceNow(),history=inDemo()?pack.decisions:s.history.slice(0,s.revision+1);
  return {base,source,history,form:returnPlan(source,base),phase:'transfer'};
}
export function resumeReply(base){
  const sheet=inbound.get(base);
  if(!sheet)return '';
  return button('return-resume',icon('file',15)+(sheet.phase==='result'?tr('Last reviewed reply','上次已核回单'):tr('Resume reply','继续核对回单')),'link');
}
function partnerLead(sheet){
  const order=sheet.packet.readings.map(x=>x.id),ids=sheet.rows.map(r=>r.id);
  const missing=sheet.form.filter(r=>!ids.includes(r.id));
  const summary=arr=>arr.slice(0,6).join(' → ')+(arr.length>6?' …':'');
  return `<div class="returnEcho">${icon('check',16)} <b>${tr('Sheet verified','补测单匹配')} · ${sheet.ticket.key.slice(0,8).toUpperCase()}</b>
    ${sheet.fromCSV?tr('Spreadsheet input','来自表格'):tr('Partner reply','来自搭档')}</div>
    ${summary(order)!==summary(ids)?`<div class="replyOrder"><span>${tr('Received','收到')}　${summary(order)}</span><b>${tr('By ID','按编号')}　${summary(ids)}</b></div>`:''}
    ${missing.length?`<p class="notice">${tr('No reading yet','仍未测量')} · ${missing.slice(0,6).map(r=>r.length+' mm ('+r.id+')').join(' · ')}${missing.length>6?' …':''}</p>`:''}`;
}
async function acceptPacket(sheet,incoming,box){
  const {source,history,base}=sheet;
  if(!incoming.packet)throw {code:'format'};
  const ticket=await issuePlan(source,history);
  const rows=await receive(ticket,incoming.packet);
  const sample=canPractice(source,base)&&canonical(rows)===canonical(practiceReadings(source,base));
  const mode=sample?'practice':'manual';
  const checked=await previewReturn(source,history,rows,mode);
  if(source!==sourceNow()||base!==parentNow()||box&&(!el('drawer').open||el('partnerReply')!==box))return;
  const saved=inbound.get(base);
  if(saved?.packet.digest===incoming.packet.digest){
    current=saved;
    return current.phase==='result'?showResult():showPreview();
  }
  const next={...sheet,ticket,phase:'preview',rows:checked.readings,mode,choices:new Map(),
    packet:incoming.packet,fromCSV:!!incoming.fromCSV};
  if(saved){
    current={...sheet,next};
    return present(tr('Replace the last reply?','换一份回单？'),`<p>${tr('Save the previous one first. The new reply starts with no choices and the original decision log remains unchanged.','请先保存上一份回单。新回单从空白取舍开始，不改原记录本。')}</p>
      <div class="modalActions">${button('return-resume',tr('Back to last reply','查看上一份'),'btn light')}
      ${button('return-replace',tr('Use new reply','使用新回单'),'btn primary')}</div>`);
  }
  setIncoming(next);
}
function setIncoming(next){
  if(!next||next.source!==sourceNow()||next.base!==parentNow())return;
  inbound.set(next.base,next);current=next;s.render();showPreview();
}
export function returnAction(action,id){
  return run(async()=>{
    if(action==='return-start')return start();
    if(action==='return-load')return openFile(false);
    if(action==='return-resume'){
      const session=inbound.get(parentNow());
      if(!session||session.source!==sourceNow())return;
      current=session;return current.phase==='result'?showResult():showPreview();
    }
    if(action==='return-send'||action==='return-inbox'||action==='return-exercise'){
      const sheet=current=ticketSession(),view=s.view;
      const origin=el('drawer').open?el('drawer').firstElementChild:null;
      const valid=()=>sheet===current&&sheet.base===parentNow()&&s.view===view&&
        (!origin||el('drawer').open&&el('drawer').firstElementChild===origin);
      if(action==='return-exercise'&&inDemo())return acceptPacket(current,{packet:trainingReply});
      return action==='return-send'?shareSheet(sheet,valid):inbox(sheet,valid);
    }
    if(!current||current.source!==sourceNow())return;
    if(action==='return-copy-link')return copyLink(current);
    if(action==='return-app')return download('partner.html',pack.partnerHTML,'text/html;charset=utf-8');
    if(action==='return-ticket')return saveJSON('Plan.json',current.ticket);
    if(action==='return-sheet')return saveSheet(current);
    if(action==='return-save-reply'&&current.packet)return saveJSON('Reply.json',current.packet);
    if(action==='return-replace')return setIncoming(current.next);
    if(action==='return-original')return saveJSON('Decisions.json',current.history||current.result.receipt.history);
    if(action==='return-read'){
      const sheet=current,box=el('partnerReply');
      return acceptPacket(sheet,await readCode(sheet),box);
    }
    if(action==='return-select'){
      const sheet=current;
      return chooseReturn(sheet,(read,box)=>run(async()=>acceptPacket(sheet,await read(),box)));
    }
    if(action==='return-spark'&&current.packet&&current.phase==='preview')return loadSpark(current,run,showPreview);
    if(action==='return-fresh')return start(true);
    if(current.phase==='entry'&&['return-preview','return-practice'].includes(action))return preview(action==='return-practice');
    if(current.phase==='preview'){
      if(action==='return-edit')return showEntry();
      if(action==='return-seal')return commit();
      if(['return-use','return-hold'].includes(action)&&current.rows.some(r=>r.id===id)){
        current.choices.set(id,action==='return-use'?'use':'hold');
        refresh(id);
      }
      return;
    }
    if(current.phase!=='result')return;
    if(action==='return-reconsider'&&current.packet){
      return present(tr('Review another copy?','另核一份？'),`<p>${tr('Save this workbook and receipt first. A new review starts with the same readings and no repeat decisions. The original notebook stays unchanged.','如需留档，请先下载这份工作簿和回执。新副本保留读数，补测取舍全部留空。原记录本保持不变。')}</p>
       <div class="modalActions">${button('return-resume',tr('Back','返回'),'btn light')}${button('return-copy-review',tr('Start new review','重新核对'),'btn primary')}</div>`);
    }
    if(action==='return-copy-review'&&current.packet)return setIncoming({...current,phase:'preview',choices:new Map(),result:null});
    if(action==='return-json')return saveJSON('Repeat-receipt.json',current.result.receipt);
    if(action==='return-verify')return openFile(true);
    if(action==='return-xlsx')return download('After-repeats.xlsx',await book(current.result),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if(action==='return-another')return present(tr('Start another copy?','另填一份？'),`
      <p>${tr('Save this repeat receipt first. A new blank sheet will start from the same original review.','请先保存本次补测回执。新空表沿用同一份原始复核记录。')}</p>
      <div class="modalActions">${button('return-start',tr('Back','返回'),'btn light')}${button('return-fresh',tr('New copy','新建副本'),'btn primary')}</div>`);
  });
}
