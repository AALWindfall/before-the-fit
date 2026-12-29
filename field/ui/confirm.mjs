import {$,button,esc,icon,modal,saveJSON,state,tr} from './base.mjs';
import {keys,compute} from '../counting/count.mjs';
import {choices,emptyPractice,practiceRecord} from '../counting/confirm.mjs';

// Kept only in this tab, separate from the editable counter, notebook and scores.
const practice=new Map();
const name=k=>({
 start:tr('Start','起号'),stride:tr('Direction','方向'),stop:tr('Stop','末号'),written:tr('Written','实填')
})[k];
const question=k=>({
 start:tr('Did the first crossing count?','开表这次过线，算进报数了吗？'),
 stride:tr('Which crossings counted?','往哪个方向过线才数？'),
 stop:tr('What number was called at the stop?','停表时报到几？'),
 written:tr('How many cycles were finally submitted?','最后交上去的周期数是多少？')
})[k];
const show=(k,v)=>v==null?tr('Unknown','未知'):k==='stride'&&[1,2].includes(v)?
 (v===1?tr('1 · One way','1 · 同向'):tr('2 · Both ways','2 · 双向')):esc(v);
const verdict=v=>({match:tr('Agrees','相符'),mismatch:tr('Conflict','不符'),ask:tr('Unresolved','待澄清')})[v];
const hints={
 C006:['First crossing counts as 1','Count both ways','Stop at 31','15 cycles written'],
 C029:['Final N is still 32','16 was on the draft','Call 0 at the start','Count both ways','Stop at 32'],
 C026:['Group 3 counted one way','Call one at the start','Forgot whether the last call was 30 or 31','Wrote 30 cycles'],
 C030:['Start at 0','Stop at 32','Wrote 16','I recall counting both ways','My partner insists on one way','We disagree']
};
function highlight(note,source){
 if(!source)return esc(note);
 const points=[...note];
 return esc(points.slice(0,source.from).join(''))+'<mark>'+esc(source.quote)+'</mark>'+esc(points.slice(source.to).join(''));
}
function excerpt(s){
 return s.quote===s.context?esc(s.context):highlight(s.context,
  {quote:s.quote,from:s.from-s.contextFrom,to:s.to-s.contextFrom});
}
function cite(row,answers,k){
 const {value,source}=answers[k],meaning=k==='start'||k==='stride';
 const other=k==='written'?'stop':'written';
 const clauses=choices(row.note,'start');
 const list=choices(row.note,k).map(({source:s,value:n},i)=>{
  const selected=source?.from===s.from;
  const taken=!meaning&&n!=null&&answers[other].value!=null&&answers[other].source.from===s.from;
  const j=clauses.findIndex(c=>c.source.from===s.contextFrom);
  const gloss=!state.zh&&hints[row.id]?.[j];
  return button('cf-cite:'+i,`<span><span lang="zh">${excerpt(s)}</span>${gloss?'<em>'+esc(gloss)+'</em>':''}</span>
   <small>${taken?name(other)+' · ':meaning?'':(n??'—')+' · '}#${s.from+1}</small>`,'cfChoice','aria-pressed="'+selected+'"'+(taken?' disabled':''));
 }).join('');
 const values=meaning?(k==='start'?[0,1]:[1,2]).map(n=>button('cf-value:'+n,
  k==='start'?(n?tr('1 · Count it','1 · 算入'):tr('0 · Start at zero','0 · 不计')):show(k,n),
  'cfValue','aria-pressed="'+(value===n)+'"'+(!source?' disabled':''))).join(''):'';
 return `<div class="cfLine"><h3 class="cfPrompt" tabindex="-1">${question(k)}</h3><span>Spark · ${show(k,row.fields[k])}</span></div>
  <p class="cfHint">${meaning?tr('Pick a phrase, then choose its meaning.','先点选原话，再选含义。'):
    tr('Pick a number in context. Stop and written need separate mentions.','点选带原话的数字。末号和实填要分别引用两处。')}
    ${tr('# = position in the Chinese note, starting at 1.','# 代表原文位置，从 1 开始。')}</p>
  <div class="cfChoices">${list}</div>
  <div class="cfValues">${values}${button('cf-value:unknown',tr('Unknown','未知'),'cfValue','aria-pressed="'+(value===null)+'"')}</div>
  <div class="cfLine" role="status"><span>${tr('Your reading','你的判断')} · <b>${show(k,value)}</b></span>
   ${source?button('cf-clear',tr('Clear citation','清除引用'),'link'):''}</div>`;
}
function compare(row,answers){
 const {result}=practiceRecord(row,answers);
 const v=k=>answers[k].value;
 const math=result.cycles==null?tr('Need a start, direction and later stop.','还需要起号、方向和大于起号的末号。'):
   `(${v('stop')} − ${v('start')}) ÷ ${v('stride')} = ${result.cycles} ${tr('cycles','周期')}`;
 return `<div class="cfLine"><h3 class="cfPrompt" tabindex="-1">${tr('Spark → Your reading','星火 → 你的判断')}</h3>
   <span class="cfHint">${tr('Tap a row to revise.','点任一行修改。')}</span></div>
  <div class="cfCompare">${keys.map((k,i)=>{
    const {value,source}=answers[k];
    return button('cf-step:'+i,`<span>${name(k)}</span><span>${show(k,row.fields[k])} → ${show(k,value)}</span>
      <small>${source?'#'+(source.from+1)+' · <span lang="zh">'+excerpt(source)+'</span>':tr('No citation','未引用')}</small>`,'cfBack');
   }).join('')}</div>
  <div class="cfResult"><strong>${math}</strong>
    <p>${tr('Written','实填')} ${show('written',v('written'))} · ${verdict(result.label)}</p>
    <p>${tr('Spark verdict','星火判断')} · ${verdict(row.labels.model)}<br>${tr('Arithmetic on Spark’s fields','按星火原字段计算')} · ${verdict(compute(row.fields).label)}</p></div>`;
}

export function confirmAction(action,id,row,translation){
 if(action==='cf-open'||action==='cf-reset'){
  if(!practice.has(row.id)||action==='cf-reset')practice.set(row.id,{step:0,answers:emptyPractice()});
 }
 const p=practice.get(row.id);
 if(!p)return;
 const {answers}=p,prior=p.step,key=keys[prior];
 if(action==='cf-save')return saveJSON('Counting-practice-'+row.id+'.json',practiceRecord(row,answers));
 if(action==='cf-step'&&/^[0-4]$/.test(id))p.step=Number(id);
 if(key&&action==='cf-cite'){
  const choice=choices(row.note,key)[id];
  if(choice&&(choice.value!==null||choice.source.from!==answers[key].source?.from))answers[key]=choice;
 }
 if(key&&action==='cf-value')answers[key].value=id==='unknown'?null:Number(id);
 if(key&&action==='cf-clear')answers[key]={value:null,source:null};
 const i=p.step,k=keys[i];
 const steps=keys.map((field,n)=>button('cf-step:'+n,name(field)+'<b>'+esc(answers[field].value??'—')+'</b>',
   'cfTab',n===i?'aria-current="step"':'')).join('');
 const view=`<section class="cf">
  <p class="cfHint">${tr('Teaching exercise. Readings may be wrong. No human evaluation or change to Spark scores.','仅供教学练习，原话仍可能读错。练习不计入人工评测，不改星火得分。')}</p>
  <div class="cfSource"><div lang="zh">${highlight(row.note,k&&answers[k].source)}</div>
   ${!state.zh&&translation?'<p>'+esc(translation)+'</p>':''}</div>
  ${k?'<div class="cfSteps">'+steps+'</div>'+cite(row,answers,k):compare(row,answers)}
  <div class="cfActions">${k?
    (i<3?button('cf-step:4',tr('Review all','查看汇总'),'link'):button('cf-step:2',tr('Back','上一步'),'link'))+
    button('cf-step:'+(i+1),(i===3?tr('Recalculate','复算'):tr('Next','下一项'))+icon('next',16),'btn primary'):
    button('cf-reset',tr('Start over','重新练习'),'link')+button('cf-save',icon('down',16)+tr('Save JSON','下载 JSON'),'btn primary')}</div>
 </section>`;
 if(action==='cf-open')return modal(esc(row.id)+' · '+tr('Check the note','核实原话'),view);
 const drawer=$('#drawer'),prev=drawer.scrollTop;
 drawer.querySelector('.dialogBody').innerHTML=view;
 const move=i!==prior||action==='cf-reset';
 const target=move?'.cfPrompt':'[data-act="'+action+(id==null?'':':'+id)+'"]';
 (drawer.querySelector(target)||drawer.querySelector('.cfPrompt')).focus({preventScroll:true});
 drawer.scrollTop=move?0:prev;
}
