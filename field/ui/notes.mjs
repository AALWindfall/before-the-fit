import {desk,state as s,tr,esc,number,button,icon,iconbutton,modal,close,alertText,download,saveJSON,chip,eyebrow,option,demoText,renderHeader,whyWord,choiceWord,noteType,code,pack,fact,href,repo,say} from './base.mjs';
import {start,assign,exampleDraft,flipTest,calculate,verifyLedger,seal,plan,clone,sha} from '../review.mjs';
import {checkReceiptBook,encodeReceiptBook} from '../booklet.mjs';
import {rack,trend} from './plots.mjs';
import {witnessNote} from './witness.mjs';
import {workspaceAction,imports,repeatSheet,returnButton} from './workspace.mjs';
import {capacity} from '../bench.mjs';
import {gloss} from './gloss.mjs';
import {archiveNote,timingWarning,windowAction} from './windows.mjs';
import {archiveCycles} from '../camera/identity.mjs';
import {fit} from '../precision.mjs';
const nextOpen=id=>{
 const items=s.draft.items;
 const first=items.findIndex(r=>r.id===id);
 return items.slice(first+1).concat(items.slice(0,first)).find(r=>r.choice==='open')?.id;
};
const selected=()=>s.revision==null?s.draft:s.history[s.revision].draft;
const textOf=(r,i)=>archiveCycles(desk)?archiveNote(r):`<div class="originalNote" lang="zh-CN">${esc(r.note)||tr('No note','无备注')}</div>${desk.demo&&!s.zh?`<div class="gloss">${gloss[i]}</div>`:''}`;
const jumpOrder=()=>s.challenge?['F3','B3']:desk.rows.map(r=>r.id);
const hasEntry=()=>s.history.length>0;
const exportHistory=()=>s.history.slice(0,s.revision==null?s.history.length:s.revision+1);
const hasDecision=d=>d.items.some(x=>x.choice==='use'||x.choice==='hold');
const ready=()=>hasDecision(s.draft)&&(!s.challenge||['B3','F3'].every(id=>s.draft.items.find(x=>x.id===id)?.choice!=='open'));
const controls=()=>`<div class="buttonrow">${s.revision==null&&desk.demo?button('to:start',icon('play',15)+tr('Try two notes','先试一题'),'btn light introBtn'):''}${button('notebook',icon('list')+tr('All ','全部 ')+desk.rows.length+tr(' trials',' 条'),'btn light') }${button('files',icon('file')+tr('CSV & files','CSV 与文件'),'btn light')}</div>`;
const badgeStatus=d=>chip(choiceWord(d.choice),d.choice==='use'?'green':d.choice==='hold'||d.choice==='block'?'orange':'');
const displayValue=(label,value,unit)=>`<div class="measure"><span>${label}</span><strong>${esc(value)||'—'} <small>${value&&unit}</small></strong></div>`;
export function notePage(){
 if(s.revision!=null)return resultView();
 const p=plan(desk,s.draft),idx=desk.rows.findIndex(r=>r.id===s.focus),r=desk.rows[idx],d=s.draft.items[idx];
 const order=jumpOrder(),index=order.indexOf(r.id);
 const jump=nextOpen(s.focus);
 const active=s.challenge?order.filter(id=>s.draft.items.find(x=>x.id===id)?.choice!=='open').length:desk.rows.length-p.open;
 const done=active===order.length;
 const blocked=!!r.block;
 const later=s.history.length>0;
 const intro=archiveCycles(desk)?timingWarning():s.challenge?tr('Two notes left before you pack up. Decide which runs to use, then reveal gravity.','收起单摆前，还有两条备注待核对。先决定是否采纳，再看重力加速度。'):tr('Read the note for this timed run. Decide before you see the fit.','先看本轮计时期间的记录，作出取舍后再看拟合结果。');
 const heading=later?tr('Revise the review','修订复核单'):tr('Which pendulum runs <span class="inkMark">count?</span>','这次单摆实验，<span class="inkMark">哪些数据能用？</span>');
 const responseTag=desk.manual?tr('No inference','未推理'):r.appeal?tr('Incident → Usable?','异常 → 可用？'):noteType(r.state);
 return renderHeader(heading,intro,controls())+`
 <div class="spread">
 <section class="paper noteCard">
  <div class="cardHeader"><div class="tabline">${eyebrow(demoText())}<span class="smallSlash"></span><span class="technical">${index>=0?(index+1)+' / '+order.length:esc(r.id)}</span></div>
  <div class="buttonrow small">${iconbutton('back-note','prev',tr('Previous note','上一条'),index<=0)}${iconbutton('next-note','next',tr('Next note','下一条'),index>=order.length-1||index===-1)}</div></div>
  <div class="slip">
    <div class="slipBody">
     <div class="readHead${r.id.length>5||[r.length,r.cycles,r.seconds].some(v=>v.length>7)?' longRead':''}"><span class="trialID">${esc(r.id)}</span><div class="readings">
      ${displayValue(tr('Length','摆长'),r.length,'mm') }${displayValue(tr('Cycles','周期数'),r.cycles,'') }${displayValue(tr('Time','计时'),r.seconds,'s')}
     </div></div>
     ${textOf(r,idx)}${witnessNote(r.id)}
    </div>
   </div>
   ${desk.manual?`<div class="modelSummary"><span class="modelStamp">${icon('file',15)} CSV · ${desk.csv.slice(0,8)}</span><span class="statusLabel">${tr('Manual review · no model','人工复核 · 未调用模型')}</span></div>`:`<div class="modelSummary"><div class="wrapLine"><span class="modelStamp">${icon('spark',15)} Spark 1.7B</span><span class="statusLabel">${responseTag}</span></div>
   ${button('raw:'+r.id,tr('See replies','查看原话')+icon('next',14),'link')}</div>`}
   ${blocked?`<div class="notice warn">${icon('lock')} ${tr('Missing or invalid ','以下信息缺失或无效，')}${esc(tr(r.block+'. ',r.block.split(', ').map(v=>({length:'摆长',cycles:'周期数',time:'时间'})[v]||v).join('、')+'。'))}${archiveCycles(desk)?tr('Keep the blank. A longer trace is required.','保留空缺，要数够 20 周期需要更长的轨迹。'):tr('Correct the source before fitting.','请更正原始记录后重新运行。')}</div>`:`
    <div class="choices">
    ${button('decide:hold',icon('pause')+tr('Hold for review','暂缓采纳'),'choice hold'+(d.choice==='hold'?' chosen':''),'aria-pressed="'+(d.choice==='hold')+'"')}
    ${button('decide:use',icon('check')+tr('Keep this run','采纳本轮'),'choice use'+(d.choice==='use'?' chosen':''),'aria-pressed="'+(d.choice==='use')+'"')}
    </div>`}
   <div class="smallMeta">
    ${d.choice==='hold'&&!blocked?`<label class="reason">${tr('Why?','原因')} <select id="reason">${['unclear','timing','count','interference','other',...(d.reason==='example'?['example']:[])].map(k=>option(k,whyWord(k),d.reason===k)).join('')}</select></label>`:
      d.choice==='open'?`<span>${tr('Hold keeps the note out of the fit. The record stays.','暂缓只让这条不参与拟合，原记录仍然保留。')}</span>`:`<span>${choiceWord(d.choice)} · ${whyWord(d.reason)}</span>`}
    ${['hold','use'].includes(d.choice)?button('decide:open',tr('Undo','撤销'),'link'):''}
    ${!s.challenge&&jump?button('next-open',tr('Next open','下一条待定')+icon('next',14),'link jumpOpen'):''}
   </div>
  </section>
  <section class="instrument">
   <div class="instrumentTitle"><div>${eyebrow(tr('Repeat plan','补测计划'))}<h2>${tr('Coverage by length','各摆长完成情况')}</h2></div>
    <div class="target"><label for="goal">${tr('Target','每组目标')}</label><select id="goal">${Array.from({length:10},(_,i)=>option(i+1,i+1,s.draft.target===i+1)).join('')}</select></div></div>
   <div class="rackBox">${rack(p,r.mm,s.draft.target)}</div>
   <div class="legend"><span><i class="legendDot"></i>${tr('Kept','已采纳')}</span><span><i class="legendDot empty"></i>${tr('Gap','补测缺口')}</span><span class="units">${tr('Length in mm','摆长单位 mm')}</span></div>
   <div class="tally"><div><b>${p.accepted}</b><span>${tr('kept','已采纳')}</span></div><div><b>${p.open}</b><span>${tr('open','待定')}</span></div><div><b>${p.low===p.gap?p.gap:p.low+'–'+p.gap}</b><span>${tr('repeats','待补测')}</span></div></div>
   ${s.challenge?`<div class="stageHint">${['F3','B3'].map(id=>button('open:'+id,(s.draft.items.find(x=>x.id===id).choice!=='open'?icon('check',13):'')+id,'stepTag'+(id===s.focus?' active':''))).join('')}<span>${tr(p.examples+' demo choices prefilled.','已预填 '+p.examples+' 条演示决定。')}</span></div>`:''}
   <div class="callrow">
    ${button('commit',icon(later?'edit':done?'unlock':'lock',17)+(later?tr('Save revision & fit','保存修订并拟合'):tr('Seal choices & reveal','封存决定，查看拟合'))+icon('arrow',17),'btn primary widebtn',s.busy||!ready()?'disabled':'')}
   </div>
   <div class="footHint">${s.challenge&&!done?tr('Decide on the two highlighted notes first.','请先决定 F3 和 B3 的取舍。'):desk.rows.every(x=>x.block)?tr('Fill in the missing measurements and reopen the CSV.','请先填写数值，再打开 CSV。'):!hasDecision(s.draft)?tr('Make at least one decision.','请至少完成一项取舍。'):p.open?tr('Open rows stay out of the fit.','未决定的记录不纳入拟合。'):tr('Your choices are saved in this tab until you leave.','离开前请下载，选择只保留在当前页面。')}</div>
  </section>
 </div>
 <div class="belowRow">
   <span>${icon('info',16)} ${desk.manual?tr('Local CSV. This page never uploads your records.','本机 CSV。页面不会上传你的记录。'):tr('Recorded local inference. No upload or live model.','回放本机推理记录，页面不上传数据，也不在线调用模型。')}</span>
   <div class="buttonrow">${later?button('resume',tr('Return to last version','返回上个版本'),'link'):''}
   ${button('blank',tr('Start with a blank review','从空白复核单开始'),'link')}
   ${desk.demo?button('restart',icon('reset',14)+tr('Restart case','重置案例'),'link'):''}</div>
 </div>`;
}
function resultView(){
 const i=s.revision,snap=s.history[i],out=snap.result,draft=snap.draft;
 const simple=desk.demo&&draft.items.every(r=>['B3','F3'].includes(r.id)||r.choice==='block'||r.reason==='example');
 const f3=draft.items.find(x=>x.id==='F3'),b3=draft.items.find(x=>x.id==='B3');
 const alternate=desk.demo?calculate(desk,assign(draft,'F3',f3.choice==='use'?'hold':'use')):null;
 const demo=desk.demo&&b3.choice!=='open'&&f3.choice!=='open'&&simple&&Number.isFinite(out.g)&&Number.isFinite(alternate.g);
 const fromLatest=s.revision===s.history.length-1;
 return renderHeader(tr('Your sealed review','已封存的复核单'),tr('Revision ','第 ')+(i+1)+tr(' · Selection saved before calculation.',' 版 · 已先记录取舍，再进行计算。'),controls())+`
 <div class="spread results">
  <section class="paper resultCard"><div class="cardHeader">${eyebrow(archiveCycles(desk)?tr('Illustrative fit only','拟合仅供演示'):tr('Calculated gravity','拟合重力加速度'))}${chip(icon('lock',13)+' V'+(i+1),'green')}</div>
   <div class="gValue">${number(out.g,5)} <span>m/s²</span></div>
   ${archiveCycles(desk)?`<p class="angleFlag">${timingWarning()}</p>`:''}
   ${out.g==null?`<p class="notice warn">${tr('Use at least three lengths. The slope must be positive and large enough to resolve numerically.','至少需要三个不同摆长，且斜率为正、数值变化足以分辨。')}</p>`:''}
   <div class="tally compact"><div><b>${out.accepted}</b><span>${tr('kept','已采纳')}</span></div><div><b>${out.k}</b><span>${tr('lengths','摆长组')}</span></div><div><b>${out.gap}</b><span>${tr('repeats','待补测')}</span></div></div>
   ${trend(out)}
   <div class="formula">${tr('Mean T² per length · Free intercept','每个摆长先求 T² 均值 · 自由截距')}<span>g = 4π² / m</span></div>
   <div class="fitFurther"><span>${tr('Extra digits for replay only.','多保留的位数仅供复算。')}</span>${out.g!=null&&out.k>=4?button('stability',tr('Omit one length','少一个摆长会怎样？')+icon('next',14),'link'):''}</div>
  </section>
  <section class="instrument reveal">
   ${demo?`${b3.choice==='hold'?`<p class="notice">${tr('Revisit B3. The bob came close but did not touch the ruler.','也请回看 B3。摆球差点撞到尺子，实际并未接触。')}</p>`:''}
     ${eyebrow(tr('The quiet trap · F3','容易忽视的一条 · F3'))}
     <h2>${tr('A closer answer can hide a worse decision.','数值更接近，依据却更弱。')}</h2>
     <p>${tr('The question mark in F3 is still unexplained. Here is what changes if only that choice is reversed.','F3 里的问号仍然没有解释。只改变这一条，看看会发生什么。')}</p>
     <table class="miniCompare"><thead><tr><th>F3</th><th>g (m/s²)</th><th>${tr('Repeats','待补测')}</th></tr></thead><tbody>
     ${[out,alternate].map((x,j)=>`<tr><td>${choiceWord(j?(f3.choice==='use'?'hold':'use'):f3.choice)} ${j?'':chip(tr('yours','本版'),'green')}</td><td>${number(x.g,6)}</td><td>${x.gap}</td></tr>`).join('')}</tbody></table>
     <p class="subtle">${tr('9.80665 m/s² is a conventional reference. It cannot tell us what happened in the lab.','9.80665 m/s² 是约定标准值，无法证明这次实验操作是否可靠。')}</p>
     ${button('flips',tr('See all 28 one-row changes','查看全部 28 种单条变动')+icon('arrow',15),'link')}
     `:
     `${eyebrow(tr('Shortfalls','补测缺口'))}<h2>${tr('What still needs a run?','哪些摆长还需要再做？')}</h2>${desk.demo&&simple&&b3.choice==='hold'?`<p class="notice">${tr('Check B3 again. The bob came close, without making contact.','请再看 B3。摆球差点碰到尺子，实际并没有接触。')}</p>`:''}${gapList(out)}`}
     <div class="repeatLink">${button('gaps',icon('list',16)+tr('Repeat sheet','补测单')+' · '+out.gap,'link')}<span>${esc(out.lengths.filter(b=>b.gap).slice(0,4).map(b=>b.mm+' × '+b.gap).join('  ·  '))}${out.lengths.filter(b=>b.gap).length>4?' …':''}</span></div>
     ${returnButton(snap)}
     <div class="revealActions">${button('xlsx',icon('down')+tr('Workbook','工作簿'),'btn primary') }${button('ledger',icon('file')+tr('Decision log','复核记录'),'btn light')}</div>
     <div class="buttonrow flexbet">${button('history',icon('lock',15)+snap.seal.slice(0,12),'link mono') }${button('revise',icon('edit',14)+(fromLatest?tr('Revise','另存修订'):tr('Revise from latest','从最新版修订')),'link')}</div>
  </section>
 </div>
 <div class="belowRow"><span>${demoText()} · ${tr('Open rows are excluded.','未决定项不纳入。')}</span><div class="buttonrow">${button('to:proof',icon('flip',15)+tr('Try a cell swap','试着互换两格'),'link')}${button('test-book',tr('Verify workbook','核对工作簿'),'link') }${button('history',tr('History','版本记录'),'link') }${button('to:camera',tr('Check real traces','查看真实轨迹')+icon('arrow',16),'link')}</div></div>`;
}
function gapList(out){
 return `<div class="tableClip"><table><thead><tr><th>mm</th><th>${tr('Kept','采纳')}</th><th>${tr('Held','暂缓')}</th><th>${tr('Open','未定')}</th><th>${tr('Repeat','补测')}</th></tr></thead><tbody>${out.lengths.map(l=>`<tr><td>${l.mm}</td><td>${esc(l.use.join(', '))||'—'}</td><td>${esc([...l.hold,...l.block].join(', '))||'—'}</td><td>${l.open.length}</td><td><b>${l.gap}</b></td></tr>`).join('')}</tbody></table></div>${out.missing.length?`<p>${tr('Missing length','摆长缺失')} ${esc(out.missing.join(', '))}</p>`:''}`;
}
function alternateText(r){
 let alt;try{alt=JSON.parse(r.alt.raw)}catch{}
 return alt?.result==='可用'?tr('Usable','可用'):alt?.result==='复查'?tr('Review','复查'):tr('Check reply','查看回复');
}
function additionalReading(r){
 if(pack.plan.source!==desk.source||desk.manual)return '';
 const card=pack.plan.cards.find(x=>x.id===r.id),detail=card.detail,sourceIdx=desk.rows.indexOf(r);
 const pieces=[detail.proof?.span,detail.veto,detail.delay].filter(x=>typeof x==='string'&&x&&r.note.includes(x));
 return `<div class="traceCue">${tr('CSV line ','CSV 第 ')}${sourceIdx+2}${tr('',' 行')} · Trials!E${sourceIdx+5} → I${sourceIdx+5}</div>
  ${pieces.length?`<p>${tr('Rule cues','规则线索')} · <b lang="zh">${esc([...new Set(pieces)].join(' / '))}</b></p>`:''}
  ${card.response?`<details><summary>${tr('Clarification question','是否还要追问')} · ${card.q.copied?card.q.flag?tr('Ask','待问'):tr('Settled','明确'):tr('Quote rejected','引文未通过')}</summary>${code(card.response.raw)}
    <p>${tr('A confirmed incident is settled, too. This question only helps order follow-ups.','已确定的异常也算“明确”。这个问题只帮你安排追问顺序。')}</p>${button('follow-note:'+r.id,tr('In question list','在追问单查看')+icon('next',13),'link')}</details>`:''}`;
}
export function noteModal(a,id) {
 if(a==='follow-note'){s.askId=id;s.view='ask';close();s.render(true);return true}
 if(a==='stability'&&s.revision!=null){
  const {draft,result}=s.history[s.revision];
  const kept=new Set(draft.items.filter(d=>d.choice==='use').map(d=>d.id));
  const rows=result.points.filter(p=>p.n).map(p=>{
   const g=fit(desk.rows,r=>kept.has(r.id)&&r.mm!==p.mm).g;
   return {...p,g,diff:g===null?null:g-result.g};
  });
  const finite=rows.filter(r=>r.diff!==null);
  const max=finite.length?Math.max(...finite.map(r=>Math.abs(r.diff))):0;
  modal(tr('Leave out one length','逐组拿掉一个摆长'),`<p>${tr('Refit after omitting all kept trials of one length at a time. This checks sensitivity to the length groups. It does not estimate a confidence interval or change the sealed worksheet.','每次暂时去掉一个摆长下的全部已采纳记录，再拟合一次。此处观察结果对各组的敏感程度，不代表置信区间，也不会改动封存记录。')}</p>
    <div class="tableClip"><table><thead><tr><th>${tr('Omit','去掉')} / mm</th><th>n</th><th>g (m/s²)</th><th>Δg (m/s²)</th></tr></thead>
    <tbody>${rows.map(r=>`<tr class="${r.diff!==null&&Math.abs(r.diff)===max?'focusrow':''}"><td>${r.mm}</td><td>${r.n}</td><td>${number(r.g,6)}</td><td>${r.diff>0?'+':''}${number(r.diff,6)}</td></tr>`).join('')}</tbody></table></div>
    <p>${tr('Full fit','全部纳入')} · ${number(result.g,6)} m/s². ${tr('A large shift is a reason to check the setup, never a rule for deleting a point.','变化较大时应回看装置和记录，不能以此为由直接删点。')}</p>`);
  return true;
 }
 if(a==='notebook'||a==='length'){
  const draft=selected(),byLength=a==='length'?Number(id):null;
  const rows=desk.rows.map((r,i)=>{
   if(byLength&&r.mm!==byLength)return '';
   const d=draft.items[i];
   return `<tr><td>${button('open:'+r.id,esc(r.id),'link mono')}</td><td>${esc(r.length||'—')}</td><td lang="zh">${esc(r.note)}</td><td>${badgeStatus(d)}<small>${whyWord(d.reason)}</small></td><td>${desk.manual?'—':button('raw:'+r.id,tr('View','查看'),'link')}</td></tr>`;
  }).join('');
  modal(byLength?byLength+' mm':demoText(),`<p>${!desk.demo?tr('Choose an ID to inspect it. Missing measurements stay blocked.','点编号核对记录。缺失数值的行不能采纳。'):tr('Select an ID to inspect a decision. Prefilled examples follow the first proposal. Missing measurements cannot be filled from text.','点编号核对原记录。演示预填采用首轮建议，缺失的数值不能从备注推算。')}</p>
  <div class="tableClip"><table class="records"><thead><tr><th>ID</th><th>mm</th><th>${tr('Original note','原始备注')}</th><th>${tr('Choice','决定')}</th><th>Spark</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="modalActions">${button('notebook',tr('All trials','全部记录'),'btn light') }${button('close',tr('Back to desk','回到复核台'),'btn primary')}</div>`,true);
 }else if(a==='raw'){
   if(desk.manual)return true;
   const r=desk.rows.find(x=>x.id===id);
   modal(esc(id)+' · '+tr('Local replies','本机回答'),`${textOf(r,desk.rows.indexOf(r))}
   <h3>${tr('First reading','第一遍')} · ${noteType(r.state)}</h3>${code(r.response.raw)}
   <p class="micro">${r.response.ms} ms · ${esc(r.response.finish)} · ${r.response.inTokens} in / ${r.response.outTokens} out · ${tr('Verbatim','逐字引用')} ${r.copy?'✓':'×'}</p>
   <h3>${tr('Alternate question','换一种问法')} · ${alternateText(r)}</h3>${code(r.alt.raw)}
   ${r.appeal?`<p class="notice">${tr('The second reading found a possible correction. Only your decision can admit the row.','第二次读到了可能的澄清。仍须由你决定是否采纳。')}</p>`:''}
   ${additionalReading(r)}
   ${r.responses.length?`<details><summary>${tr('Three extra questions','三次额外追问')}</summary>${code(r.responses.map(z=>[z.axis,z.raw]))}</details>`:''}
   <details><summary>${tr('Reproduction details','复现信息')}</summary>${code({input:{note:r.note},first:r.response,alternate:r.alt,device:desk.env.gpu,model:desk.env.weights,harness:desk.env.harness})}</details>
   <div class="modalActions">${button('open:'+r.id,tr('Inspect this row','核对本条'),'btn primary')}</div>`);
 }else if(a==='history'){
   modal(tr('Revision history','修订历史'),`<p>${tr('Each entry links to the previous choice digest. This is a local consistency check, not a signature or a trusted timestamp.','各版按决定摘要串联，只验证本地内容是否一致，不提供身份签名或可信时间戳。')}</p>${s.history.map((r,i)=>`<div class="stamp"><b>V${i+1} · ${number(r.result.g,6)} m/s² · ${r.result.gap} ${tr('repeats','轮补测')}</b><div class="mono tiny">${r.seal}</div>${button('version:'+i,tr('Inspect','查看'),'link')}</div>`).join('')}`);
 }else if(a==='gaps')repeatSheet(s.history[s.revision],gapList(s.history[s.revision].result));
 else if(a==='flips'){
  const f=flipTest(desk);
  modal(tr('One wrong choice at a time','一次只改一项'),`<p>${tr('Start from the synthetic answer key, with 15 eligible rows and a target of three per length. In 13 of 28 single mistakes, the fit moves closer to 9.80665. We identified this example after inspecting the data.','从模拟答案中 15 条完整可用记录出发，每个摆长目标 3 条。28 次单条错误改动中，13 次使拟合值更接近 9.80665。这是看过数据后找出的教学案例。')}</p>
  ${href('https://www.bipm.org/en/committees/cg/cgpm/3-1901/resolution-2',tr('Source of standard gravity','标准重力加速度来源'))}
  <div class="tableClip"><table><thead><tr><th>ID</th><th>${tr('Change','改动')}</th><th>g (m/s²)</th><th>${tr('Gap','缺口')}</th><th>${tr('Closer?','更接近？')}</th></tr></thead>
  <tbody>${f.changes.map(x=>`<tr ${x.id==='F3'?'class="focusrow"':''}><td>${x.id}</td><td>${choiceWord(x.change)}</td><td>${number(x.g,6)}</td><td>${x.gap}</td><td>${x.closer?tr('Yes','是'):'—'}</td></tr>`).join('')}</tbody></table></div>`);
 }else return false;
 return true;
}


export function filesDialog(){
 const docs=hasEntry()?`<p>${tr('Save or verify V'+exportHistory().length+' with earlier revisions. Unsealed changes are excluded.','保存或核对第 '+exportHistory().length+' 版及此前修订。未封存的更改不计入。')}</p>
 <div class="buttonrow">${button('xlsx',icon('down')+tr('Workbook','工作簿'),'btn primary') }${button('ledger',icon('file')+tr('Decision log','复核记录'),'btn light') }${button('test-book',tr('Verify exported XLSX','验证已导出的表格'),'btn light')}</div>`:'';
 modal(tr('Local files','本地文件'),`${docs}
 <h3>${tr('Resume or check a saved review','恢复或核对已保存的版本')}</h3>
 <p>${tr('Recalculate the log against this source. A valid import opens the saved history in place of the current session. Save any changes first.','程序会用当前原始记录重算。导入有效记录后会替换当前页面的历史，请先保存自己的修改。')}</p>
 <div class="buttonrow">${button('load',icon('up')+tr('Open decision log','打开复核记录'),'btn light')}</div>
 ${imports()}
 <h3>${tr('Run Spark on a private CSV','在本机调用星火')}</h3>
 <p>${tr('Use a nonempty note on each row. The local program runs Spark through SparkACEHarness. Keep the generated page and captures on your machine.','每条备注均需有内容。本地程序通过 SparkACEHarness 运行星火。生成的页面和推理记录含有原文，请留在本机。')}</p>
 ${code('node field/local-desk.mjs my-trials.csv my-run')}
 ${href(repo+'#personal',tr('Local setup & CSV format','本地配置与 CSV 格式'))}
 ${desk.demo?`<h3>${tr('Original 30 + 48 row review','旧版 30 条与 48 条复核')}</h3>${href(repo+'/blob/main/Review.html',tr('Get the earlier offline version','下载旧版离线工具'))}`:''}`);
}
export function importLocal(mode){
 const input=document.createElement('input');input.type='file';input.accept=mode==='log'?'.json':'.xlsx';
 input.addEventListener('change',async()=>{
  const f=input.files[0]; if(!f)return;
  const ledgerForBook=exportHistory();
  try{
   if(mode==='log'){
     if(f.size>8e6)throw Error('Decision log too large');
     const ledger=await verifyLedger(desk,JSON.parse(await f.text()));
     s.history=ledger;s.draft=clone(ledger.at(-1).draft);s.revision=ledger.length-1;s.view='notes';
     close();s.render(true);alertText(tr('Verified and recalculated.','已逐版重算并核对。'));
   }else{
     if(f.size>15e6)throw Error('Workbook too large');
     const bytes=new Uint8Array(await f.arrayBuffer());
     const expected=await encodeReceiptBook(pack.layout,desk,ledgerForBook,desk.demo?pack.camera.rows:null);
     if(await sha(bytes)!==await sha(expected))throw Error(tr('This file differs from the current unedited export.','文件与当前未经改动的导出不一致。'));
     const v=await checkReceiptBook(bytes,pack.layout,desk,ledgerForBook,desk.demo?pack.camera.rows:null);
     modal(tr('Export verified','工作簿验证通过'),`<p class="notice">${tr('Matches this review, including all workbook parts and the formula caches.','各部分与本次复核记录一致，包括公式缓存。')}</p>${code(v)}`);
   }
  }catch(e){modal(tr('Verification stopped','未通过核对'),`<p class="notice warn">${esc(e.message)}</p><p>${tr('The current review has not been replaced. A workbook resaved in Excel can have different bytes.','当前记录未被替换。Excel 再次保存也可能改变文件字节。')}</p>`)}
 });
 input.click();
}
export async function noteAction(a,id){
 if(a.startsWith('window-')||a==='archive-cell')return windowAction(a,id);
 if(workspaceAction(a,id))return;
 if(noteModal(a,id))return;
 if(a==='files')return filesDialog();
 if(a==='load'||a==='test-book')return importLocal(a==='load'?'log':'book');
 if(a==='xlsx'||a==='ledger'){
  if(!hasEntry())return;
  const history=exportHistory();
  if(a==='ledger')return saveJSON('Decisions.json',history);
  const data=await encodeReceiptBook(pack.layout,desk,history,desk.demo?pack.camera.rows:null);
  await checkReceiptBook(data,pack.layout,desk,history,desk.demo?pack.camera.rows:null);
  download('Before-the-Fit.xlsx',data,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  return;
 }
 if(a==='restart'||a==='blank'){
   if((s.history.length||s.draft.items.some(r=>!['example','incomplete','pending'].includes(r.reason)))&&!id){
     return modal(tr('Start over?','开始新的复核？'),`<p>${tr('This clears this tab. It leaves downloaded files alone.','将清空本页中的操作，已保存的文件不受影响。')}</p><div class="modalActions">${button('close',tr('Cancel','取消'),'btn light')}${button(a+':yes',tr('Clear tab','清空本页'),'btn primary')}</div>`);
   }
   s.history=[];s.revision=null;s.challenge=a==='restart'&&desk.demo;s.draft=start(desk,s.challenge,archiveCycles(desk)?1:3);s.focus=s.challenge?'F3':desk.rows[0].id;
 }else if(a==='open'){
   if(s.revision!=null){
    const r=s.history[s.revision].draft.items.find(x=>x.id===id);
    return modal(esc(id)+' · '+choiceWord(r.choice),`${textOf(desk.rows.find(x=>x.id===id),desk.rows.findIndex(x=>x.id===id))}${witnessNote(id)}<p>${whyWord(r.reason)}</p><div class="modalActions">${desk.manual?'':button('raw:'+id,'Spark','btn light')}${button('revise:'+id,tr('Revise from latest','从最新版修订'),'btn primary')}</div>`);
   }
   s.focus=id;
 }else if(a==='version'){
   s.view='notes';s.revision=Number(id);
 }else if(a==='resume')s.revision=s.history.length-1;
 else if(a==='revise'){
   if(s.history.length>=capacity(desk))return alertText(tr('Revision limit. Download your log before starting again.','已达修订上限。请先保存记录，再开启新复核。'));
   s.draft=clone(s.history.at(-1).draft);s.revision=null;s.challenge=false;s.focus=id||s.focus;
 }else if(a==='next-open'){
   s.focus=nextOpen(s.focus)||s.focus;
 }else if(a==='next-note'||a==='back-note'){
   const all=jumpOrder(),i=all.indexOf(s.focus);
   s.focus=all[i+(a==='next-note'?1:-1)]||s.focus;
 }else if(a==='decide'){
   s.draft=assign(s.draft,s.focus,id);
   const prior=s.focus;
   if(s.challenge&&id!=='open'&&jumpOrder().includes(prior)){
    const pending=jumpOrder().find(k=>s.draft.items.find(x=>x.id===k).choice==='open');
    if(pending)s.focus=pending;
   }
   say(prior+' '+choiceWord(id)+(prior!==s.focus?' · '+s.focus:''));
 }else if(a==='commit'){
   if(s.history.length>=capacity(desk)||s.busy||s.revision!=null||!ready())return;
   s.busy=true;
   try{
    const snap=await seal(desk,s.history,s.draft);
    s.history.push(snap);s.revision=s.history.length-1;
    say(tr('Review sealed.','已封存。')+' '+number(snap.result.g,5));
   }finally{s.busy=false}
 }else return;
 close();s.render(['commit','restart','blank','version','revise','resume'].includes(a));
 if(a==='decide'&&s.challenge&&ready()&&window.matchMedia('(max-width:910px)').matches)document.querySelector('.callrow')?.scrollIntoView({block:'nearest'});
}

