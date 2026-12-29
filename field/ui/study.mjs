import {studies,state as s,pack,tr,esc,number,button,icon,iconbutton,modal,close,eyebrow,option,renderHeader,code,fact,href,repo,$,count,chip,saveJSON,holdWord,noteType} from './base.mjs';
const lists=()=>s.group==='fresh'?[['changed',tr('12 second opinions','12 条复议')],['miss',tr('Missed reviews','漏放')],['extra',tr('Extra holds','误拦')],['all',tr('All 201','全部 201 条')]]:[['miss',tr('Missed reviews','漏放')],['extra',tr('Extra holds','误拦')],['all',tr('All 132','全部 132 条')]];
function subset(){
 return studies[s.group].filter(x=>s.list==='changed'?x.third!==x.final:s.list==='miss'?x.label!=='clear'&&!x.final:s.list==='extra'?x.label==='clear'&&x.final:true);
}
const interpretations={
 U066:'They called “one” at the start, “two” on the next same-direction crossing, stopped at “twenty” and logged twenty cycles.',
 U040:'They counted thirty crossings in both directions after starting at zero. That is fifteen periods, not thirty.',
 U060:'The note gives only length, count and time. The synthetic key asks for process evidence. That choice is debatable.',
 U078:'Counting and timing are fine, but nobody saw whether someone pushed the bob.',
 H102:'The watch started about 0.3 seconds late, as seen on video.',
 U185:'The first response dropped one closing quote. Our exact-substring check did not accept it.'
};
const armNames=()=>[
 ['keywords',tr('Keywords','关键词')],...(s.group==='fresh'?[['ruleAlone',tr('Context rules alone','仅上下文规则')]]:[['cueOnly',tr('Cue alone','仅提示规则')]]),['first',tr('First pass','首轮')],['second',tr('Three questions + clauses','三问与分句')],...(s.group==='fresh'?[['third',tr('Context check','分句复读')],
 ['alternate',tr('Alternate alone','只用另一问法')],['withoutModelAppeal',tr('Reopen by rules alone','仅凭规则复议')],['final',tr('With second opinion','加入复议')]]:[['final',tr('Context check','分句复读')]])
];
export function studyPage(){
 const fresh=s.group==='fresh',study=studies.report[fresh?'holdout':'unseen'],m=study.methods;
 const current=subset();
 if(!current.some(x=>x.id===s.record))s.record=current[0].id;
 const r=current.find(x=>x.id===s.record),i=current.indexOf(r);
 const good=r.final===(r.label!=='clear');
 return renderHeader(tr('Where did Spark go wrong?','星火在哪些地方判断错了？'),tr('Explore every recorded answer. A second opinion never changes a sealed decision.','逐条查看原始回答。复议建议不会改动已封存的决定。'),
 `<div class="buttonrow">${button('to:queue',tr('Question test','追问评测')+icon('arrow',14),'btn primary')}${button('to:count',tr('Counting','计数试验'),'btn light')}${button('p17','P17 · '+tr('Late start','慢半拍'),'btn light') }</div>`)+`
 <div class="studyGrid">
  <section class="panel studyStats">
   <div class="seg switches">${button('group:fresh',tr('201 · Test B','201 条 · B 组'),'segItem'+(fresh?' active':''))}${button('group:blind',tr('132 · Test A','132 条 · A 组'),'segItem'+(!fresh?' active':''))}</div>
   <h2>${fresh?tr('One change went too far.','有一条不该改。'):tr('More questions, more holds.','多问三次，多拦六条。')}</h2>
   <p>${fresh?tr('Of 12 reopened rows, 11 were usable. U066 would have slipped through. We kept the original holds and show both opinions.','12 条复议中，11 条确实可用，U066 却会被漏放。保留原暂缓决定，同时列出两种意见。'):tr('The new lens fixed an old example but failed to recover H102 here. The three questions held six more clear notes.','新方法解决了旧例，却没找出这里的 H102。三次追问又多拦了 6 条正常记录。')}</p>
   <div class="studyMetrics"><span>${study.need} ${tr('need review','应复核')}</span><span>${study.n-study.need} ${tr('clear','可用')}</span></div>
   <div class="tableClip"><table class="metricsTable"><thead><tr><th>${tr('Proposal policy','候选策略')}</th><th>${tr('Miss','漏放')}</th><th>${tr('Extra','误拦')}</th><th>${tr('Held','暂缓')}</th></tr></thead><tbody>
   ${armNames().map(([k,label])=>`<tr class="${k==='final'?'focusrow':''}"><td>${label}</td><td>${m[k].missed}</td><td>${m[k].extra}</td><td>${m[k].held}</td></tr>`).join('')}
   </tbody></table></div>
   <div class="wrapLine">${chip(tr('Target missed','目标未达成'),'orange')}${button('studyinfo',tr('Protocol & limits','方案和限制')+icon('arrow',14),'link')}</div>
   <p class="micro">${tr('Two runs × ','两次运行，每次 ')+study.repeat.requests+tr(' requests. Matching visible answers on this device. Same-system AI examples, no human labels.',' 次请求。本机两次可见回答一致。同一系统的独立 AI 上下文出题，无人工标注。')}</p>
  </section>
  <section class="paper casePanel">
   <div class="cardHeader">${eyebrow(tr('Review a case','案例复核'))}<select id="studyList" aria-label="${tr('Filter examples','筛选记录')}">${lists().map(([v,label])=>option(v,label,s.list===v)).join('')}</select></div>
   <div class="caseChooser"><div class="buttonrow small">${iconbutton('case-prev','prev',tr('Previous','上一条'),i===0)}<select id="record" aria-label="${tr('Example ID','记录编号')}">${current.map(x=>option(x.id,x.id,s.record===x.id)).join('')}</select>${iconbutton('case-next','next',tr('Next','下一条'),i+1>=current.length)}</div><span>${i+1} / ${current.length}</span></div>
   <div class="caseQuote"><b lang="zh">${esc(r.note)}</b>${!s.zh&&interpretations[r.id]?`<p>${interpretations[r.id]}</p>`:''}</div>
   <div class="caseVerdicts">
    ${fact(tr('First','首轮'),holdWord(r.first))}${fact(fresh?tr('If applied','若采纳复议'):tr('Context','分句复读'),holdWord(r.final))}${fact(tr('Key','参考标签'),noteType(r.label))}
   </div>
   <div class="notice ${good?'':'warn'}">${icon(good?'check':'info',19)}<div><b>${good?tr('Matches the key','与标签一致'):tr('Would need correction','需要纠正')}</b><p lang="zh">${esc(r.why)}</p></div></div>
   <div class="buttonrow">
   ${button('studyraw',tr('Original JSON','原始 JSON')+icon('next',14),'link')}
   ${['U066','U040'].includes(r.id)?button('counter',tr('Test the count','试算周期数')+icon('arrow',16),'btn primary'):''}</div>
   ${fresh?`<div class="missLine"><span>${tr('If applied · 4 misses','若采纳 · 四条漏放')}</span>${studies.fresh.filter(x=>!x.final&&x.label!=='clear').map(x=>button('miss:'+x.id,x.id,'stepTag'+(x.id===r.id?' active':''))).join('')}</div>`:''}
  </section>
 </div>
 <div class="belowRow"><span>${tr('A missed review is an unsafe suggestion. An extra hold adds work.','漏放意味着有风险的记录进入候选，误拦意味着需要更多人工检查。')}</span>
 <div class="buttonrow">${button('delivery',icon('sheet',15)+tr('Delivery','交付核对'),'link')}${button('studydata',icon('down',15)+tr('Scores','下载评分'),'link') }${href(repo+'/tree/main/field/data',tr('Raw captures','完整推理记录'))}</div></div>`;
}
export function counterResult(first,last,both) {
 if(!Number.isInteger(first)||![0,1].includes(first)||!Number.isInteger(last)||last<=first||last>999)return null;
 return (last-first)/(both?2:1);
}
function drawCounter(){
 const n=Number($('#endLabel').value),f=Number($('#startLabel').value),both=$('#both').value==='2',value=counterResult(f,n,both);
 const dots=Math.min(32,Math.max(0,n-f+1));
 $('#countOut').innerHTML=value==null?'<p>'+tr('Enter a final label above the first.','末次报数应大于起点编号。')+'</p>':
 `<div class="mathLine">(${n} − ${f}) / ${both?2:1} = <strong>${value}</strong> ${tr('cycles','周期')}</div>
 <svg class="dotchart" viewBox="0 0 500 58" role="img" aria-label="${tr('Labels and intervals','报数与间隔')}">${Array.from({length:dots},(_,i)=>{
  const dx=468/(dots-1||1),x=16+dx*i;
  return `${i===dots-1?'':`<path d="M${x} 22h${dx}" stroke="#3455c8" stroke-width="2"/>`}<circle cx="${x}" cy="22" r="4" fill="${!i?'#c94721':'#3455c8'}"/><text x="${x}" y="44" text-anchor="middle" font-size="10" fill="#374570">${i+f}</text>`;
 }).join('')}</svg><p>${n-f+1>32?tr('First 32 labels shown. ','图示前 32 个编号。'):''}${tr('This assumes a start on the line, every passage recorded in the selected directions, no omissions and no reversal of numbering.','假设从过线开始，按所选方向逐次计数，没有漏记或折返编号。')}</p>`;
}
export function studyAction(a,id){
 const row=studies[s.group].find(x=>x.id===s.record);
 if(a==='case-prev'||a==='case-next'){
   const list=subset(),i=list.findIndex(x=>x.id===s.record);
   s.record=list[i+(a==='case-prev'?-1:1)]?.id||s.record;
 }else if(a==='miss'){s.group='fresh';s.record=id;s.list='miss'}
 else if(a==='group'){s.group=id;s.list=id==='fresh'?'changed':'miss';s.record=id==='fresh'?'U066':'H102'}
 else if(a==='studydata')return saveJSON('Study-scores.json',studies.report);
 else if(a==='studyraw')return modal(row.id+' · '+tr('Captured outputs','推理记录'),`<p lang="zh">${esc(row.note)}</p>
 <h3>${tr('First pass','首轮')}</h3>${code(row.raw)}
 ${row.answer?`<h3>${tr('Alternate question','复议追问')}</h3>${code(row.answer)}`:''}
 ${row.id==='U066'?`<p class="notice warn">${tr('The quote copied the ending correctly but omitted “起表那下就报1” — the very fact that changes the answer.','第二次逐字抄到了后半句，却省去了决定结论的“起表那下就报1”。')}</p>`:''}
 ${row.checks.length?`<details><summary>${tr('Three extra answers','三次额外回答')}</summary>${code(row.checks)}</details>`:''}
 <details><summary>${tr('Decision trace','决定过程')}</summary>${code(row)}</details>`);
 else if(a==='counter'){
   const two=row.id==='U040';
   modal(tr('Labels are not elapsed cycles','报数与周期'),`<p lang="zh">${esc(row.note)}</p>
   <div class="scopeControls countControls">
   <label>${tr('Start label','起点编号')}<select id="startLabel">${option(0,'0',two)}${option(1,'1',!two)}</select></label>
   <label>${tr('Stop label','末次报数')}<input id="endLabel" type="number" min="1" max="999" value="${two?30:20}"></label>
   <label>${tr('Count crossings','计数方向')}<select id="both">${option(1,tr('Same direction','同方向'),!two)}${option(2,tr('Both directions','两个方向'),two)}</select></label></div>
   <div id="countOut"></div><p class="micro">${tr('This manual check was added after scoring. It never changes the blind result.','计数辅助是在揭晓后加入的人工检查，不改动盲测结果。')}</p>
   <div class="modalActions">${button('to:count',tr('72 new notes','72 条新题'),'btn light')}${button('short-live',tr('Try real crossings','查看实测过零')+icon('arrow'),'btn primary')}</div>`);
   return drawCounter();
 }else if(a==='p17'){
   const v=studies.example;
   return modal(tr('P17 · What hid the late start?','P17 · 慢半拍为何漏放？'),`<div class="caseQuote"><b lang="zh">${v.note}</b><p>${tr('“The count was right. The hand on the start button was half a beat late.”','这句先肯定计次，随后指出启动滞后。')}</p></div>
   <h3>${tr('Original answer','原始回答')}</h3>${code(v.raw)}<h3>${tr('Ask only about the flagged clause','单独核对风险分句')}</h3>${code(v.sub.raw)}
   <p>${tr('The timing rule alone also catches P17. On the old 48, misses fell from 5 to 1 to 0, with two extra holds throughout. The new lens made no gain on Test A.','计时规则单独也能拦下 P17。旧 48 条的漏放依次为 5、1、0，误拦均为 2。A 组新题上没有新增收益。')}</p>
   <div class="tableClip"><table><thead><tr><th>ID</th><th>${tr('Diagnostic variant','对照措辞')}</th><th>${tr('Initial','首轮')}</th><th>${tr('Clock','计时追问')}</th></tr></thead><tbody>
   ${studies.probes.map(x=>`<tr><td>${x.id}</td><td lang="zh">${esc(x.note)}</td><td>${noteType(x.first)}</td><td>${x.clock}</td></tr>`).join('')}</tbody></table></div>`,true);
 }else if(a==='studyinfo'){
  const {unseen,holdout}=studies.report;
  return modal(tr('How to read the scores','怎样理解这些分数'),`<p>${tr('Two separate AI contexts authored and keyed the two sets. Both used the same system. Neither set was labeled by a person. The examples are related and deliberately challenging.','两套题由同一系统的不同 AI 上下文分别编写、标注，未经过人工标注。样例具有相关性，且包含有意设置的难例。')}</p>
  <p>${tr('Test A required one fewer missed review without a new extra hold. It failed and then became development data. Test B required fewer extra holds with no new missed ID. U066 broke that condition.','A 组要求至少减少一条漏放且不新增误拦。目标未达到，随后 A 组转作开发数据。B 组要求减少误拦且不新增漏放编号。U066 导致失败。')}</p>
  <p>${tr('Test B groups related notes into 68 clusters. Correct on every member rose from 29 clusters to 38. The initial answer on U185 omitted a closing quote. That row stayed on hold. U060 contains numbers alone and its reference judgment is open to debate.','B 组包含 68 个相关情境簇。整簇正确的数量由 29 增至 38。U185 首轮回答漏掉右引号，保持暂缓。U060 只有数值，参考判断存在讨论空间。')}</p>
  <p>${tr('Use the raw data to examine alternative trade-offs. No classroom error rate, speedup for people or performance on other machines is inferred.','完整原始记录可供重算。不能据此推断真实课堂错误率、人工节省时间或其他机器上的表现。')}</p>
  <div class="buttonrow">${href(repo+'/blob/main/field/PROTOCOL.md','A · 132') }${href(repo+'/blob/main/field/FINAL.md','B · 201') }${button('studydata',tr('Download scores','下载评分'),'link')}</div>
  <details><summary>${tr('Median and total call times (ms)','中位数与总耗时（毫秒）')}</summary>${code({A:unseen.times,B:holdout.times})}</details>`);
 }else if(a==='delivery'){
   const x=pack.original;
   return modal(tr('A workbook can look complete.','工作簿看起来是完整的。'),`<p>${tr('We injected two failures into separate copies. The first contained only column headings. SparkACEHarness asked us to correct it at the same path.','在独立副本中注入两种故障。第一次只留表头，SparkACEHarness 要求在原路径重新生成。')}</p>
   ${code(x.empty.feedback)}<p>${tr('Next, change the single choice in Trials!I32 from Hold to Use. The file still opened and the generic gate requested no repair. Rebuilding every part from the ledger caught the altered sheet.','再把 Trials!I32 从 Hold 改成 Use。工作簿依旧能打开，通用检查也没有要求修正。按复核记录逐项重建后，发现了被改动的表。')}</p>
   ${code(x.altered.domain)}
   <p>${tr('We regenerated and reopened the final five-sheet file. The browser can repeat the consistency check for its own unedited export.','最终重新生成并读取了五张工作表。浏览器中还可以验证自己原样导出的工作簿。')}</p>
   <details><summary>${tr('Actual Harness log','实际 Harness 记录')}</summary>${code(x)}</details>
   <div class="modalActions">${button('to:notes',tr('Review the source','复核原始记录'),'btn primary')}</div>`);
 }else return;
 s.render();
}
export function studyChange(id,value) {
 if(id==='record')s.record=value;
 else if(id==='studyList')s.list=value;
 else if(['startLabel','endLabel','both'].includes(id)){drawCounter();return true}
 else return false;
 s.render();document.getElementById(id)?.focus({preventScroll:true});return true;
}
