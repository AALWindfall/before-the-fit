import {state as s,pack,tr,esc,number,button,icon,iconbutton,modal,close,eyebrow,option,renderHeader,code,fact,href,repo,$,count,chip,saveJSON} from './base.mjs';
import {compute,keys} from '../counting/count.mjs';
import {confirmAction} from './confirm.mjs';
const {records,summary}=pack.counting;
const example=()=>records.find(x=>x.id===s.countId);
const label=k=>({match:tr('Agrees','相符'),mismatch:tr('Conflict','不符'),ask:tr('Unresolved','待澄清')})[k];
const translations={
 C068:'Call one at the starting passage to the left. Count both directions to sixteen. Write fifteen.',
 C069:'Call one at the starting passage to the left. Count leftward passages only to sixteen. Write fifteen.',
 C006:'Count one at the start, count both directions and stop at 31. The sheet says 15 periods.',
 C029:'The final N is 32. Sixteen was on the draft. Start at zero, count both ways, stop at 32.',
 C026:'The first call was one. They only counted in one direction and forgot whether they stopped at thirty or thirty-one. The sheet says thirty.',
 C030:'Start at zero. Stop at 32. Write 16. Two partners disagree about whether they counted both directions.',
 C009:'They wrote 24. Start at zero, call one on the return, count both ways, stop at 24.'
};
const summaries={
 C068:['The first call was one. Count both ways, so (16 − 1) ÷ 2 = 7.5.','起点报 1，双向都数，(16 − 1) ÷ 2 = 7.5。'],
 C069:['The first call was one. Count one way, so (16 − 1) ÷ 1 = 15.','起点报 1，只数一个方向，(16 − 1) ÷ 1 = 15。'],
 C006:['Keep all four values. Compare the suggested verdict with the number of complete intervals.','保留四个原始数值，把星火的判断和实际间隔数对照一下。'],
 C029:['Change Written from the draft 16 to the submitted 32. Check which phrase supports each number.','把实填数从草稿的 16 改为交上去的 32，核对两个数字各自对应的原话。'],
 C026:['The last label is ambiguous. Try both possible values and correct the starting label.','先核对起号。末号存疑，改用两种说法分别核对。'],
 C030:['Try one count per cycle, then two. Both stories cannot describe the same count.','试着把每周期报数从一次改成两次，两种说法给出了不同的结果。']
};
const values=()=>s.countDraft||example().fields;
const integer=x=>x===''?null:Number(x);
const express=f=>{
 const v=compute(f),complete=v.cycles!=null;
 const expr=complete?'('+f.stop+' − '+f.start+') ÷ '+f.stride:'(stop − start) ÷ stride';
 const touched=keys.some(k=>f[k]!==example().fields[k]);
 return `<div class="counterMath"><div class="microlabel">${touched?tr('YOUR EDIT','你的修改'):tr('SAME FOUR FIELDS','同一组四项输入')}</div>
   <div>${esc(expr)} = <strong>${v.cycles??'—'}</strong> <small>${tr('cycles','周期')}</small></div>
   <div class="counterVerdict">${tr('Written','实填')} ${esc(f.written??'—')} · ${label(v.label)} · ${tr('Arithmetic only','只核算术')}</div></div>`;
};
const textEntry=(k,l,v)=>`<label>${l}<input type="number" min="1" max="999" step="1" id="${k}" value="${v??''}" inputmode="numeric"></label>`;
export function countPage(){
 const row=example(),v=values();
 const i=records.indexOf(row);
 const live=`<div class="buttonrow">${button('to:study',icon('prev',15)+tr('Model tests','模型评测'),'btn light')}${button('count-raw',tr('See replies','查看原话')+icon('next',15),'btn light')}</div>`;
 const cases=[['C006',tr('Recount','重算')],['C029',tr('Draft','草稿')],['C026',tr('Missing stop','末号存疑')],['C030',tr('Two accounts','方向冲突')]];
 const methodNames=[['rules',tr('Simple rules','简单规则')],['direct',tr('Direct question','直接提问')],['model',tr('Four fields + verdict','四项与判断')],['arithmetic',tr('Recompute fields','按四项重算')],['screened',tr('Recompute + checks','重算并核据')]];
 return renderHeader(tr('Did the numbers add up?','数字读对了，判断就对吗？'),tr('Run the arithmetic on the same reply. Try changing a single field.','对同一份星火回答重新计算。试着修改一项输入。'),live)+`
 <div class="spread countStudy">
  <section class="paper casePanel">
   <div class="cardHeader">${eyebrow(tr('Counting test · 72 notes','计数试验 · 72 条'))}<div class="buttonrow small">
    ${iconbutton('count-prev','prev',tr('Previous case','上一个案例'),!i)}
    <select class="mono" id="countCase" aria-label="${tr('Choose a case','选择案例')}">${records.map(r=>option(r.id,r.id,r.id===row.id)).join('')}</select>
    ${iconbutton('count-next','next',tr('Next case','下一个案例'),i===records.length-1)}</div></div>
   <div class="caseQuote"><b lang="zh">${esc(row.note)}</b>${!s.zh&&translations[row.id]?`<p>${translations[row.id]}</p>`:''}</div>
   <div class="wrapLine countOrigin"><span class="modelStamp">${icon('spark',15)} Spark 1.7B</span> ${tr('Model verdict','模型判断')} ${chip(label(row.labels.model),row.labels.model===row.key.label?'green':'orange')}</div>
   <div class="scopeControls countSlots">
    <label>${tr('Start','起号')}<select id="start">${['',0,1].map(n=>option(n,n===''?'—':n,(v.start??'')===n)).join('')}</select></label>
    <label>${tr('Calls / cycle','每周期报数')}<select id="stride">${['',1,2].map(n=>option(n,n===''?'—':n===1?tr('1 · one way','1 · 同向'):tr('2 · both ways','2 · 双向'),(v.stride??'')===n)).join('')}</select></label>
    ${textEntry('stop',tr('Stop','末号'),v.stop)}${textEntry('written',tr('Written','实填数'),v.written)}
   </div>
   <div id="liveCount" aria-live="polite">${express(v)}</div>
   <div class="wrapLine countTools">${button('count-reset',icon('reset',14)+tr('Model fields','还原模型输入'),'link')}${button('cf-open',icon('edit',15)+tr('Check the note','核实原话'),'btn light cfOpen')}${button('count-key',tr('Check reference','对照参考')+icon('next',14),'link')}</div>
   <p class="countHint">${summaries[row.id]?tr(...summaries[row.id]):esc(row.key.why)}</p>
  </section>
  <section class="panel studyStats">
    <div class="wrapLine">${cases.map(([id,t])=>button('count-pick:'+id,id+' · '+t,'stepTag'+(row.id===id?' active':''))).join('')}</div>
    <h2>${tr('Check the source and the sum.','先核对原话，再算周期。')}</h2>
    <p>${tr('Recalculate C006 from the four fields. On C029, compare the draft with the submitted number and select the words that support your choice.','用四个字段重算 C006。再打开 C029，对照草稿与实填数字，选出支持你判断的原话。')}</p>
    <div class="tableClip"><table class="metricsTable"><thead><tr><th>${tr('Method','方法')}</th><th>${tr('Right','正确')}</th><th>${tr('Wrong match','误报相符')}</th><th>${tr('Asked','交回')}</th></tr></thead><tbody>
    ${methodNames.map(([key,name])=>{const m=summary.methods[key];return `<tr class="${key==='screened'?'focusrow':''}"><td>${name}</td><td>${m.correct}</td><td>${m.badMatch.length}</td><td>${m.ask}</td></tr>`}).join('')}
    </tbody></table></div>
    <p class="micro">${tr('The last three rows use the same reply for each note. The 72 reference labels include 16 cases that need clarification.','后面三行对每条备注使用同一次回答。72 条参考标签中，有 16 条需要进一步澄清。')}</p>
    <div class="wrapLine">${chip(tr('24 sets of three','24 组三联题'))}${button('count-details',tr('Protocol & results','方案与结果')+icon('next',14),'link')}</div>
    <p class="micro">${button('count-pair',tr('When two replies are identical','两份一模一样的回答')+icon('next',14),'link')}</p>
    <p class="micro">${tr('AI-authored notes and keys. Edits above are for inspection only. They never change the scores or a workbook.','备注和标签均由 AI 编写。手动修改仅供核对，不改变评分或工作簿。')}</p>
  </section>
 </div>
 <div class="belowRow"><span>${tr('Count complete intervals in one direction or half periods in both.','同方向之间为整周期，双向报数时每次间隔半周期。')}</span><div class="buttonrow">${button('count-data',tr('Download cases','下载案例'),'link')}${button('short-live',tr('Try real crossings','试算真实过零')+icon('arrow',15),'link')}</div></div>`;
}
export function countChange(k,value){
 if(k==='countCase')return pick(value);
 if(!keys.includes(k))return;
 s.countDraft={...values(),[k]:integer(value)};
 $('#liveCount').innerHTML=express(values());
}
function pick(id){
 if(!records.some(x=>x.id===id))return;
 s.countDraft=null;s.countId=id;close();s.render();
}
export function countAction(a,id){
 const row=example();
 if(a.startsWith('cf-'))return confirmAction(a,id,row,translations[row.id]);
 if(a==='count-pick')return pick(id);
 if(a==='count-prev'||a==='count-next')return pick(records[records.indexOf(row)+(a==='count-next'?1:-1)]?.id);
 if(a==='count-reset')return pick(s.countId);
 if(a==='count-key'){
   return modal(row.id+' · '+tr('Reference','参考标签'),`<div class="caseQuote"><b lang="zh">${esc(row.note)}</b><p>${esc(row.key.why)}</p></div>
    <div class="facts">${fact(tr('Spark judgment','星火判断'),label(row.labels.model))}${fact(tr('Screened','检查后'),label(row.labels.screened))}${fact(tr('Reference','参考'),label(row.key.label))}</div>
    ${code({model:row.fields,reference:Object.fromEntries(keys.map(k=>[k,row.key[k]])),signals:row.issues})}
    <p>${tr('A missing fact can keep the answer open. The reference is synthetic and can be challenged.','信息不足时可暂不判断。参考标签由 AI 生成，可回到原文核对。')}</p>`);
 }
 if(a==='count-raw')return modal(row.id+' · '+tr('Recorded local replies','本机推理回放'),`<p lang="zh">${esc(row.note)}</p><h3>${tr('Four fields and conclusion','四项与判断')}</h3>${code(row.slot.raw)}
  <h3>${tr('Direct request','直接询问')}</h3>${code(row.direct.raw)}<p>${tr('Exact quote','逐字摘录')} ${row.directCopy?'✓':'×'}</p><details><summary>${tr('Requests & checks','请求和检查')}</summary>${code(row)}</details>`);
 if(a==='count-pair'){
   const pair=records.filter(r=>['C068','C069'].includes(r.id));
   if(pair.length!==2||pair[0].slot.raw!==pair[1].slot.raw)throw Error('Check the paired outputs.');
   return modal(tr('One response. Opposite answers.','同一句回答，结论却相反。'),`
   <p>${tr('Both entries received exactly this visible four-field reply. The notes are what distinguish them.','这两条得到的四字段可见回答逐字相同。要区分它们，得回到原始备注。')}</p>
   ${code(pair[0].slot.raw)}<div class="identicalPair">${pair.map(r=>`<section><div class="wrapLine">${button('count-pick:'+r.id,r.id+icon('arrow',14),'link')}${chip(label(r.key.label),r.key.label==='match'?'green':'orange')}</div>
   <p class="pairZh" lang="zh">${esc(r.note)}</p>${s.zh?'':`<p>${translations[r.id]}</p>`}
   <b class="mono">(16 − 1) ÷ ${r.key.stride} = ${compute(r.key).cycles}</b>
   </section>`).join('')}</div>
   <p class="micro">${tr('Post hoc check. Four pairs had identical reply text and different labels in this set. These are four-field answers, separate from any extra prompt or use of the source.','事后检查。在这批题里有四对的字段回答逐字相同，标签却不同。这里只比较原始字段回答，未使用其他提问和原文。')}</p>`,true);
 }
 if(a==='count-data')return saveJSON('Crossing-counts.json',pack.counting);
 if(a==='count-details')return modal(tr('When to ask for help','哪些情况还要人工核对'),`
  <p>${tr('A separate AI context wrote 24 related triples. Each run made 144 requests. Both runs matched on every request digest, visible response and finish reason. This comparison cannot measure a classroom error rate.','由同一系统的另一独立 AI 上下文编写 24 组三联题。每次运行 144 个请求，两次的请求摘要、可见回答和结束原因逐条一致。无法推算课堂错误率。')}</p>
  <p>${tr('28 matches, 28 conflicts, 16 unresolved. A wrong match includes any match on a conflict or unresolved note. The raw direct verdict is scored even when its excerpt fails to match.','28 相符、28 冲突、16 待澄清。把冲突或待澄清误判为相符均计入误报。直接提问的原始判断也计分，即使引用不符。')}</p>
  <p>${tr('For the 56 definite cases, the target was 36 correct after checks. The recorded result was 21.','56 条可判题的预设目标为检查后正确 36 条，实测 21 条。')}</p>
  <p>${tr('Only 26 of the 56 resolvable cases have all four fields right. Arithmetic gets ten more labels right with at least one wrong field. For the screened version we require distinct numeric mentions and cues for the start and direction. These are weak checks on the source, not proof.','56 条可判记录中，四项全对只有 26 条。另有 10 条虽然字段不全对，算术判断仍碰巧正确。检查会找两个不同位置的数字及起点、方向线索，这些只能作为弱证据。')}</p>
  <p>${tr('Relative to Spark’s own verdict, screening improved 21 cases and reversed 7 correct ones. Thirteen changed without getting the right answer. Unsupported matches fell from 10 to 3. All three still require attention.','相对模型自己的判断，检查后纠正了 21 条，改错了 7 条。另有 13 条虽然变化，仍然错误。误报相符从 10 降到 3，以下三条尤其值得核对。')}</p>
  <div class="wrapLine">${summary.methods.screened.badMatch.map(x=>button('count-pick:'+x,x,'stepTag')).join('')}</div>
  <p>${tr('No method can change a review. The protocol was frozen before inspecting these notes.','这些结果不能改动复核单。看题前已固定评测方案。')}</p>
  ${href(repo+'/blob/main/field/counting/PROTOCOL.md',tr('Read the protocol','评测方案'))}
  <details><summary>${tr('All scores and IDs','全部分数与编号')}</summary>${code(summary)}</details>`);
}
