// A small, separate notebook for replies. This module can read the active
// source, but never writes to a measurement, a decision or the ranked list.
import {desk,state as s,tr,esc,button,icon,modal,close,alertText,saveJSON,$} from './base.mjs';
import {checkReply,replyLimit,fileLimit,replyFile,verifyReplies,mergeReplies} from '../witness.mjs';

let source,book=new Map(),pending;
function entries(){
  if(source!==desk){
    source=desk;
    book=new Map();
    pending=null;
  }
  return book;
}
const get=id=>entries().get(id);
const rowFor=id=>desk.rows.find(r=>r.id===id);
const status=r=>r.status==='answered'?tr('Partner reply','同伴答复'):tr('Unconfirmed','未确认');
const current=()=>[...entries().values()];
const heading=id=>esc(id)+' · '+tr('Ask the recorder','向记录人核实');

function textBlock(r,inNotebook=false){
  return `<div class="wtsNote${r.status==='unconfirmed'?' wtsPending':''}">
    <strong>${status(r)}${inNotebook?tr(' · Current tab',' · 本页补记'):''}</strong>${r.text.trim()?`<bdi dir="auto">${esc(r.text)}</bdi>`:''}</div>`;
}
export function witnessNote(id){
  const r=get(id);
  return r?textBlock(r,s.view==='notes'):'';
}
export const hasReply=id=>entries().has(id);
export function witnessBadge(id){
  const r=get(id);
  return r?`<small class="wtsBadge${r.status==='unconfirmed'?' wtsPending':''}">${status(r)}</small>`:'';
}
export function witnessEditor(id){
  return witnessNote(id)+button('witness-edit:'+id,icon('edit',14)+
    (get(id)?tr('Edit reply','修改答复'):tr('Add a reply','记下答复')),'link wtsEdit');
}

function missing(row){
  const labels={length:tr('length (mm)','摆长（毫米）'),cycles:tr('full cycles','完整周期数'),time:tr('time (s)','总时间（秒）')};
  return row.block.split(', ').map(k=>labels[k]||k).join(tr(', ','、'));
}
export function witnessPrompt(row,fallback){
  const fields=row.block&&missing(row);
  return fields?tr('Can you check the original sheet for '+fields+'?','能从原表核对这次的'+fields+'吗？'):fallback;
}
const missingButton=r=>button('witness-row:'+r.id,esc(r.id)+' · '+esc(missing(r)),'wtsField');
function gaps(){
  const blocked=desk.rows.filter(r=>r.block);
  if(!blocked.length)return '';
  return `<aside class="wtsMissing"><strong>${tr('Check these values','数值待核')}</strong>
    ${blocked.slice(0,2).map(missingButton).join('')}
    ${blocked.length>2?button('witness-gaps','+'+(blocked.length-2)+' '+tr('more','条'),'link'):''}</aside>`;
}
const loadButton=()=>button('witness-load',icon('up',14)+tr('Open JSON','打开核实单'),'link');
const saveButton=()=>button('witness-save',icon('down',14)+tr('Save JSON','保存核实单'),'link');
export function witnessShelf(){
  const n=entries().size;
  return `<section class="wtsShelf" aria-label="${tr('Partner replies','同伴核实单')}">
    ${gaps()}
    <div class="wtsBar">
      ${button('witness-log',icon('book',15)+tr('Replies','核实单')+' · '+n,'link')}
      <div>${n?saveButton():''}${loadButton()}</div>
    </div>
    ${n?`<small>${tr('Save replies separately before switching notebooks or leaving.','切换记录本或离开前，请单独保存核实单。')}</small>`:''}
  </section>`;
}

function problem(err){
  const message={
    source:tr('Open the original notebook in the same mode first.','请用相同方式打开原始记录本。'),
    empty:tr('Enter the reply or mark it unconfirmed.','请填写答复，或标为未确认。'),
    text:tr('Use up to 240 characters without control codes.','最多 240 个字符，请去掉控制字符。'),
    changed:tr('The saved contents have changed.','文件内容和保存时不一致。'),
    unknown:tr('A trial ID is missing from this notebook.','这份记录本里找不到对应编号。'),
    duplicate:tr('Repeated trial ID in this file.','核实单中有重复编号。'),
    conflict:tr('A different reply is already here. Check it before importing.','本页已有不同的答复，请先核对这条记录。')
  };
  return (err.id?err.id+' · ':'')+(message[err.code]||tr('Choose an exported partner notes JSON file.','请选择本页导出的核实单 JSON 文件。'));
}
function edit(row,prompt,en){
  const r=get(row.id);
  modal(heading(row.id),`<div class="wtsEditor">
    <div class="wtsQuestion"><div lang="zh">${esc(row.note)||tr('No note','无备注')}</div>
    ${!s.zh&&en?`<div>${esc(en)}</div>`:''}<b>${esc(prompt)}</b></div>
    <label for="wtsText">${tr('What did your partner say?','同伴怎么说？')}</label>
    <textarea id="wtsText" dir="auto" rows="3" spellcheck="false" autocomplete="off"
       aria-describedby="wtsHelp wtsLimit" placeholder="${tr('Use their words. Leave out names.','记下原话，不要写姓名。')}"></textarea>
    <div class="wtsHint"><span id="wtsHelp">${tr('No clear reply? You can leave this blank and mark it unconfirmed.','还没问清，可留空并选“未确认”。')}</span><span id="wtsLimit"></span></div>
    <p class="micro">${tr('Saved here until you leave. Check the original before deciding.','答复仅保留在本页。请到记录本对照原话，另作取舍。')}</p>
    <div id="wtsError" role="alert"></div>
    <div class="wtsActions">
      ${r?button('witness-remove:'+row.id,tr('Remove','移除'),'link'):''}
      ${button('witness-wait:'+row.id,tr('Unconfirmed','未确认'),'btn light')}
      ${button('witness-answer:'+row.id,tr('Record reply','记下答复'),'btn primary')}
    </div></div>`);
  const box=$('#wtsText');
  box.value=r?.text||'';
  function count(){
    $('#wtsLimit').textContent=box.value.length+' / '+replyLimit;
    $('#wtsError').textContent='';
  }
  box.addEventListener('input',count);
  count();
  box.focus({preventScroll:true});
}
function redraw(message){
  close();s.render();
  if(message)alertText(message);
  $('.wtsEdit')?.focus({preventScroll:true});
}
function record(row,confirmed){
  try{
    const response=checkReply({id:row.id,status:confirmed?'answered':'unconfirmed',text:$('#wtsText').value});
    entries().set(row.id,response);
    redraw(row.id+' · '+tr('Saved in this tab.','已记在本页。'));
  }catch(err){
    $('#wtsError').textContent=problem(err);
    $('#wtsText').focus();
  }
}

const logTitle=()=>tr('Partner replies','同伴核实单');
const summary=(rows,preview=false)=>`<div class="wtsList">${rows.map(r=>`<div>
    ${preview?`<b class="mono">${esc(r.id)}</b>`:button('witness-row:'+r.id,esc(r.id)+icon('next',14),'link mono')}${textBlock(r)}</div>`).join('')}</div>`;
function showLog(){
  const rows=current();
  modal(logTitle()+' · '+rows.length,`<div class="wtsLog">
    <p>${tr('The JSON keeps trial IDs, reply status, your words and file fingerprints. Save it separately from the workbook. Open the same source to restore it.','JSON 保存编号、核实状态、答复和文件摘要。核实单单独下载，不写入工作簿。恢复时请打开相同的原始记录本。')}</p>
    <div class="wtsActions">${loadButton()}${rows.length?saveButton()+button('witness-print',icon('file',15)+tr('Print replies','打印核实单'),'btn light'):''}</div>
    ${rows.length?summary(rows):`<p class="micro">${tr('Choose a question, then select Add a reply.','选一条问题，点“记下答复”即可开始。')}</p>`}
    <p class="micro">${tr('Check each reply against its original. Only a separate decision changes the fit.','答复供你对照原文。只有回到记录本作出取舍，才能影响拟合。')}</p></div>`);
}
async function download(){
  const original=desk,rows=current();
  if(!rows.length)return;
  const file=await replyFile(original,rows);
  if(desk===original)saveJSON('Partner-notes-'+desk.source.slice(0,10)+'.json',file);
}
function openReplies(){
  const input=document.createElement('input'),original=desk;
  input.type='file';input.accept='.json,application/json';
  input.onchange=async()=>{
    const file=input.files[0];
    if(!file||s.busy||desk!==original||s.view!=='ask')return;
    s.busy=true;
    try{
      if(file.size>fileLimit)throw Error('size');
      const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const incoming=await verifyReplies(original,JSON.parse(raw));
      if(desk!==original||s.view!=='ask')return;
      const combined=mergeReplies(original,current(),incoming);
      const count=combined.length-entries().size;
      pending={desk:original,incoming};
      modal(logTitle()+' · '+tr('Preview','导入预览'),`<p>${tr(
        'Source matched. '+count+' new replies. Existing replies stay in place.',
        '原始记录匹配，可新增 '+count+' 条，保留本页已有答复。'
      )}</p>${summary(incoming,true)}<div class="wtsActions">
       ${button('close',tr('Cancel','取消'),'btn light')}
       ${button('witness-accept',tr('Add replies','导入答复'),'btn primary',count?'':'disabled')}</div>`);
    }catch(err){
      if(desk!==original||s.view!=='ask')return;
      pending=null;
      modal(tr('Check the reply file','请检查核实单'),`<p class="notice warn">${esc(problem(err))}</p>
        <p>${tr('Existing replies are unchanged.','本页答复保持原样。')}</p>
        <div class="wtsActions">${loadButton()}${button('close',tr('Back','返回'),'btn light')}</div>`);
    }finally{s.busy=false}
  };
  input.click();
}

export function witnessAction(a,id,row,prompt,en){
  if(a==='witness-gaps')return modal(tr('Check the source sheet','另查原表'),
    `<p>${tr('Check these missing or invalid fields before fitting. The question order is unchanged.','这些字段缺失或无效，请先核对原表。追问排序保持不变。')}</p>
     <div class="wtsList">${desk.rows.filter(r=>r.block).map(missingButton).join('')}</div>`);
  if(a==='witness-log')return showLog();
  if(a==='witness-save')return download();
  if(a==='witness-load')return openReplies();
  if(a==='witness-accept'&&pending?.desk===desk){
    const combined=mergeReplies(desk,current(),pending.incoming);
    book=new Map(combined.map(r=>[r.id,r]));
    pending=null;
    return redraw(tr('Replies added.','已导入答复。'));
  }
  if(!row||row.id!==id||!rowFor(id))return;
  if(a==='witness-edit')return edit(row,prompt,en);
  if(a==='witness-answer'||a==='witness-wait')return record(row,a==='witness-answer');
  if(a==='witness-remove')return modal(heading(id),`<p>${tr('Remove this reply from this tab?','从本页移除这条答复吗？')}</p>
   ${witnessNote(id)}<div class="wtsActions">${button('close',tr('Cancel','取消'),'btn light')}
   ${button('witness-clear:'+id,tr('Remove','移除'),'btn primary')}</div>`);
  if(a==='witness-clear'){entries().delete(id);redraw()}
}
