import {state as s,pack,lesson,desk,tr,esc,number,button,icon,code,href,chip,eyebrow,modal,repo,noteType,saveJSON,say,$,renderHeader} from './base.mjs';
import {gloss} from './gloss.mjs';
import {rehearse} from '../exchange.mjs';

// All examples on these two pages belong to the public notebook. Never use visitors' files here.
const picture=()=>`<svg class="apparatus" viewBox="0 0 285 153" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
 <defs><radialGradient id="ball" cx=".29" cy=".24" r=".8"><stop stop-color="#accfff"/><stop offset=".42" stop-color="#587efc"/><stop offset="1" stop-color="#1f3eb8"/></radialGradient></defs>
 <g stroke="#50628b" fill="none" stroke-linecap="round"><path d="M40 135H218M65 135V15H180" stroke-width="4"/><path d="M65 116 84 135M65 36 86 15" stroke-width="2"/>
 <path d="M157 15V119M88 15H140M88 119H133M93 16V51M93 82V119" stroke-dasharray="3 4" opacity=".7"/>
 <path d="M90 21l3-5 3 5m-6 91 3 6 3-6"/>
 <path d="M110 108a104 104 0 0 0 94 0" stroke="#d36136" stroke-width="2" stroke-dasharray="2 5"/>
 <path d="M115 113l-5-5 8-1m82 7 4-6-7-1" stroke="#ba4719" stroke-width="2"/>
 <circle cx="157" cy="15" r="4" fill="white" stroke-width="2"/>
 <g class="pendulumArm"><path d="M157 15V119" stroke="#2245a4" stroke-width="2"/><circle cx="157" cy="119" r="10" fill="url(#ball)" stroke="#1c3bb2" stroke-width=".8"/></g></g>
 <text x="93" y="70" fill="#273965" text-anchor="middle" font-family="monospace" font-size="13">350 mm</text>
 <g transform="translate(239 104)" fill="#fff" stroke="#203566" stroke-width="2"><path d="M0-22V-29m-5 0H5M16-16l6-6"/><circle r="22"/><circle r="17" stroke-width="1" stroke-dasharray="1 5"/><path d="M0 0l9-10" stroke="#d6531d"/><circle r="2" fill="#203566"/></g>
 </svg>`;
function pairCard(r,i,done){
 const ok=i===0,chosen=r.id===s.pairChoice;
 const chinese=esc(r.note).replace(/这次[^，]+/,m=>done?'<mark>'+m+'</mark>':m).replace('，','，<wbr><span class="thisRun">')+'</span>';
 return `<article class="paper pairCard ${chosen?'picked':''}">
  <div class="cardHeader"><span class="trialID">${r.id}</span><span class="phaseNumber">${r.length} mm &nbsp;·&nbsp; ${r.cycles} ${tr('cycles','周期')} &nbsp;·&nbsp; ${r.seconds} s</span></div>
  <div class="slip"><div class="slipBody"><div class="originalNote" lang="zh">${chinese}</div>${s.zh?'':`<p class="gloss">${esc(gloss[i])}</p>`}</div></div>
  ${done?`<div class="pairRead"><div>${chip(icon(ok?'check':'pause',14)+tr(ok?'Keep A1':'Hold A2',ok?'采纳 A1':'暂缓 A2'),ok?'green':'orange')} ${chosen?tr('Your pick','你的选择'):''}</div>
    <p>${ok?tr('Contact was on the previous run. The bob swung freely this time.','蹭架发生在上次。这次摆球没有碰到支架。'):tr('The bob touched the stand on this run. A working stopwatch cannot undo the contact.','这次摆球蹭了支架。即使秒表正常，摆动也已经受到了干扰。')}</p>
    <div class="modelSummary"><span class="modelStamp">${icon('spark',14)} Spark · ${noteType(r.state)}</span>${button('pair-raw:'+r.id,r.response.ms+' ms '+icon('next',14),'link')}</div></div>`:
   button('choose:'+r.id,tr('Keep ','采纳 ')+r.id+icon('arrow',16),'btn light pickBtn')}
 </article>`;
}
export function startPage(){
 const done=!!s.pairChoice;
 return `<div class="labIntro"><div>${eyebrow(tr('Try it · Synthetic lab notebook','先试一题 · 模拟实验记录'))}
 <h1>${tr('Same time. <span class="inkMark">Which run counts?</span>','计时相同，<span class="inkMark">哪次能用？</span>')}</h1>
 <p>${tr('You’re timing a pendulum to measure gravity. If the bob touches the stand during a run, set that run aside. Read both notes before you pack up.','你和同伴用单摆测重力加速度。计时期间，摆球如果蹭到支架，这次数据就要先放一边。拆架前，你会采纳下面哪一次？')}</p></div>${picture()}</div>
 <div class="pairGrid">${lesson.rows.slice(0,2).map((r,i)=>pairCard(r,i,done)).join('')}</div>
 ${done?`<div class="wrapUp"><div><h3>${tr('“This time” changes the decision.','看清“这次”发生了什么。')}</h3><p>${tr('A keyword flagged both. Spark’s recorded first answers and a context rule distinguished them. Only you decide which runs enter the fit.','关键词会同时拦下这两条。星火首轮回答和上下文规则都分清了先后。最后由你决定哪条纳入计算。')}</p></div>
  <div class="buttonrow">${button('choose:again',icon('reset',15)+tr('Retry','重试'),'link')}
  ${button('to:notes',(desk.demo&&s.challenge&&s.revision==null?tr('Try F3 & B3','试一试 F3 和 B3'):tr('Your notebook','返回记录本'))+icon('arrow'),'btn primary')}</div></div>`:
 `<div class="wrapUp"><div>${button('choose:unsure',tr('I’m unsure · explain both','还不确定，看看两条的区别')+icon('next',15),'link')}</div>${button('to:notes',tr('Open notebook','打开记录本')+icon('arrow',16),'btn light')}</div>`}
 <div class="belowRow"><span>${icon('info',15)} ${tr('Practice only. Nothing is recorded in your notebook or sent to a server.','练习不写入记录本，也不会上传选择。')}</span><div class="buttonrow">${button('local-files',tr('Use my CSV','用自己的 CSV'),'link')}${button('to:queue',tr('Test Spark','检验星火'),'link')}${button('to:proof',tr('Check a workbook','核对交接表'),'link')}${button('to:relay',tr('Check a reply','试收补测回单')+icon('arrow',15),'link')}</div></div>`;
}
export function startAction(a,id){
 if(a==='choose'){
  s.pairChoice=id==='again'?'':id;s.render();
  say(s.pairChoice?tr('Keep A1. Hold A2.','采纳 A1，暂缓 A2。'):tr('Try again','再试一次'));
  if(matchMedia('(max-width:720px)').matches)$('.pairGrid')?.scrollIntoView({block:'start'});
 }else if(a==='pair-raw'){
  const r=lesson.rows.find(row=>row.id===id);
  modal('Spark · '+id,`<h3>${noteType(r.state)} · ${r.response.ms} ms</h3>${code(r.response.raw)}
  <p>${tr('The model read the Chinese note alone. The stopwatch reading, answer key and English gloss were absent from its request.','模型只读到中文备注。秒表读数、参考答案和英译均未进入请求。')}</p>${code(r.response)}${href(repo+'/blob/main/spark.mjs',tr('Request template','请求模板'))}`);
 }
}

const variant=stage=>pack.receipt.runs.find(r=>r.stage===(stage==='changed'?'swapped':stage));
function mmPlan(arr,other=[],cls='diff'){
 const remaining=other.slice();
 return arr.map(mm=>{
  const idx=remaining.indexOf(mm);
  if(idx>=0)remaining.splice(idx,1);
  return `<span class="tagMm ${other.length&&idx===-1?cls:''}">${mm}</span>`;
 }).join('');
}
const readText=v=>v==='Use'?tr('Use','采纳'):tr('Hold','暂缓');
function cellLine(t,changed){
 return `<tr><td>${button('witness:'+t.id,t.id+icon('next',13),'link mono')}</td><td>${t.choiceCell.slice(7)}</td><td>${readText(t.sealed.toLowerCase()==='use'?'Use':'Hold')}</td><td class="${changed?'errCell':'liveCell'}">${readText(t.read)}</td><td>${readText(t.cached)}</td></tr>`;
}
export function proofPage(){
 if(s.proofError)return `<p class="notice warn">${tr('Could not verify the demo. Open this file locally or via HTTPS.','演练未能核验，请在本机打开文件或使用 HTTPS。')} ${esc(s.proofError)}</p>`;
 const proof=s.rehearsal,stage=proof?.stage||'original',changed=stage==='changed',restored=stage==='restored';
 const {result,receipt}=variant(stage);
 const ref=result.fromSeal;
 const rows=result.witnesses;
 const live=proof?.lengths||result.fromColumnI.repeatMm;
 return renderHeader(tr('Same totals. <span class="inkMark">Same plan?</span>','总数没变，<span class="inkMark">补测单就没变吗？</span>'),
  tr('A lab partner sends back a spreadsheet. Check which lengths you would actually set up.','同伴传回一份表。你要确认，明天究竟该把摆长调到多少。'),
  `<div class="buttonrow">${button('to:notes',icon('book',16)+tr('Notebook','回到记录本'),'btn light')}</div>`)+`
  <div class="spread proofGrid">
   <section class="paper">
    <div class="cardHeader">${eyebrow(tr('Demo copy · Trials sheet','演示副本 · Trials 工作表'))}${chip(changed?tr('Edited','已调换'):restored?tr('Restored','已恢复'):tr('Original','原始文件'),changed?'orange':'green')}</div>
    <div class="proofTally"><div><b>${ref.used}</b> ${tr('kept','已采纳')}</div><div><b>${ref.repeats}</b> ${tr('repeats','待补测')}</div></div>
    <p>${tr('Only the choices in column I can change here. Column J still shows the last calculation saved in the file.','这里只改 I 列的两格决定。J 列显示文件内保存的上一次计算结果。')}</p>
    <div class="tableClip"><table class="proofCells"><thead><tr><th>ID</th><th>${tr('Cell','单元格')}</th><th>${tr('Sealed','已封存')}</th><th>${tr('I · read','I 列实读')}</th><th>${tr('J · cache','J 列缓存')}</th></tr></thead><tbody>${rows.map(r=>cellLine(r,changed)).join('')}</tbody></table></div>
    <div class="buttonrow">${button(changed?'restore':'swap',icon(changed?'reset':'flip',17)+(changed?tr('Restore original','恢复原件'):tr('Swap B3 & F3','互换 B3 与 F3')),'btn primary',s.busy?'disabled':'')}
     ${button('witness:B3',tr('Trace a cell','追溯单元格')+icon('arrow',15),'link')}</div>
   </section>
   <section class="instrument handoff">
    <div class="cardHeader">${eyebrow(tr('Repeat lengths · mm','待补测的摆长 · mm'))}${icon('sheet',19)}</div>
    <div class="comparePlans"><div><span>${tr('Sealed','封存记录')}</span><div>${mmPlan(ref.repeatMm,live,'gone')}</div></div>
    <div><span>${tr('Saved cache','上次缓存')}</span><div>${mmPlan(result.cachedPlan.repeatMm)}</div></div>
    <div><span>${tr('Column I','按 I 列复算')}</span><div>${mmPlan(live,ref.repeatMm)}</div></div></div>
    <div class="proofVerdict ${changed?'hot':''}">
     <h2>${changed?tr('Stop. One length moved.','先别交接，摆长变了。'):restored?tr('Back to the sealed plan.','已恢复原补测单。'):tr('Both copies agree.','当前两份记录一致。')}</h2>
     <p>${changed?tr('You would repeat 450 mm twice and skip 850 mm. The old totals and cached formulas hide the switch.','你会把 450 mm 补做两次，漏掉 850 mm。只查总数或旧公式缓存，都会错过这次调换。'):tr('Each choice matches its recorded decision. Try swapping the two cells and leave the formula caches untouched.','每个决定都对得上。试着互换两格，故意保留上次计算时的公式缓存。')}</p>
     ${changed?`<div class="mono">g &nbsp; ${number(ref.g,6)} → ${number(proof.g,6)} m/s²</div>`:''}
    </div>
    ${proof?`<div class="digestLine">${icon('check',15)} ${tr('Rebuilt in this browser','本页实算')} · SHA-256 ${proof.digest.slice(0,12)}…</div>`:''}
   </section>
  </div>
  <div class="belowRow"><span>${tr('Fixed synthetic example. Your workbook and choices stay untouched.','仅使用固定模拟案例，你的工作簿和选择保持原样。')}</span>
  <div class="buttonrow">${button('to:relay',tr('Continue to repeats','继续补测')+icon('arrow',14),'link')}${button('receipt',tr('View Harness receipt','查看 Harness 回执')+icon('next',14),'link')}${href(repo+'/tree/main/field/handoff',tr('Reproduce','复跑'))}</div></div>
  <details class="labDetails"><summary>${tr('What ran here and what ran on the laptop?','浏览器与本机程序各做了什么？')}</summary>
   <p>${tr('This page rebuilds the example workbook in memory, verifies its bytes against a recorded input, reads the two choices and recomputes the plan. It never opens a private file. On the laptop, SparkACEHarness authorized five read-only inputs, ran our check_handoff operation and issued a receipt for each stage. The checker is project code.','页面在内存里重建样表，与已录制的输入逐字节校验，读出两个决定，再复算补测单。它不访问你的文件。本机实验由 SparkACEHarness 逐项授权五份只读输入，调用本项目编写的 check_handoff 操作，每个阶段留下回执。')}</p>
   ${proof?code({...proof,reads:proof.reads}):''}
   ${code(receipt.inputs)}
  </details>`;
}
export async function runProof(stage){
 if(s.busy)return;
 s.busy=true;
 try{
  const output=await rehearse(pack.layout,lesson,pack.camera.rows,pack.decisions,pack.receipt,stage);
  s.rehearsal=output;
 }catch(e){s.proofError=e.message}finally{s.busy=false}
 if(s.view==='proof'){
  s.render();if(s.proofError)return;say($('.proofVerdict h2').textContent);
  if(stage!=='original'&&matchMedia('(max-width:910px)').matches)$('.handoff').scrollIntoView({block:'nearest'});
 }
}
export function proofAction(a,id){
 if(a==='swap'||a==='restore')return runProof(a==='swap'?'changed':'restored');
 const run=variant(s.rehearsal?.stage||'original');
 if(a==='witness'){
  const row=run.result.witnesses.find(t=>t.id===id);
  const i=lesson.rows.findIndex(r=>r.id===id);
  return modal(id+' · '+row.choiceCell,`<div class="caseQuote"><b lang="zh">${esc(row.note)}</b>${s.zh?'':'<p>'+esc(gloss[i])+'</p>'}</div>
  <p class="mono">trials.csv #${row.csvLine} → ${row.noteCell} → ${row.choiceCell}</p>
  <h3>${tr('Two local Spark readings','本机星火两种问法')}</h3>${code([row.first,row.alternate])}
  <p>${tr('Sealed','封存')} · ${row.logCell} · ${row.sealed} &nbsp; → &nbsp; ${tr('Read','实读')} · ${row.choiceCell} · ${row.read}</p>
  <details><summary>${tr('Full evidence','完整记录')}</summary>${code(row)}</details><div class="modalActions">${button('witness:'+(id==='B3'?'F3':'B3'),tr('Other cell','另一格'),'btn light')}${button('close',tr('Back','返回'),'btn primary')}</div>`);
 }
 if(a==='receipt')return modal(tr('Local run · read only','本机运行 · 只读'),`<p>SparkACEHarness · StructuredSkillExecutor</p>
  <p>${tr('Five authorized inputs. No modified files or outputs inside the granted workspace. This receipt documents a local execution, not an independent signature.','五份输入获得授权。授权工作区内没有修改或输出文件。这是一次本机运行记录，不提供独立签名。')}</p>
  <div class="buttonrow">${button('get-receipt',icon('down')+'receipt.json','btn primary')}${button('get-delivery',icon('down')+'Delivery.json','btn light')}</div>
  ${code(run)}`,true);
 if(a==='get-receipt')saveJSON('receipt.json',pack.receipt);
 if(a==='get-delivery')saveJSON('Delivery.json',pack.original);
}
