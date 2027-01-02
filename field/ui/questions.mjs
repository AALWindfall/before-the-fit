import {pack,state as s,desk,tr,esc,button,icon,iconbutton,option,eyebrow,modal,close,chip,renderHeader,noteType,choiceWord,demoText,href,repo,code,saveJSON,say,$,number} from './base.mjs';
import {archiveCycles} from '../camera/identity.mjs';
import {priority,ordered} from '../queue/priority.mjs';
import {gloss} from './gloss.mjs';
import {noteAction} from './notes.mjs';
import {hasReply,witnessAction,witnessBadge,witnessEditor,witnessNote,witnessPrompt,witnessShelf} from './witness.mjs';

const {summary:stats,items}=pack.questionTest;
const planLink=repo+'/blob/898d29bd42f0855ceb061082342387d303d0cd2f/field/QUEUE-PLAN.md';
const labels=()=>({
 stack:tr('Spark + cues','星火 + 疑问规则'),words:tr('Doubt cues','专门疑问规则'),
 first:tr('Spark · first only','星火 · 只问首轮'),question:tr('Spark · follow-up only','星火 · 只问追问'),
 screen:tr('Screening rules','原筛查规则'),keyword:tr('Keywords','关键词'),order:tr('Page order','记录原序')
});
const phrasing=(topic,note)=>!note?.trim()?tr('What do we know about this run? Is the timing record complete?','这次实验当时是什么情况？计时记录完整吗？'):({
 scope:tr('Which run and group does that remark refer to? Can you point to it on the sheet?','这条批注说的是哪组、哪一次？能在原表上指出来吗？'),
 count:tr('Which crossing started the count? How many full cycles ended at the stop?','从哪次过线开始计数？停表时一共完成了几个整周期？'),
 clock:tr('When did the watch start and stop? Did it run continuously in between?','秒表在哪两个时刻启动和停止？中途有没有停过？'),
 motion:tr('During this timed interval, did anything touch or move the apparatus?','在这次计时期间，有没有碰到摆球、摆线或移动装置？'),
 source:tr('What did you mean by the note? Is there a slip or recording we can check?','你写这条备注时指的是什么？有没有纸条或录像能核对？')
})[topic];
const quoteBlock=(r,en)=>`<div class="caseQuote"><b lang="zh">${esc(r.note)||tr('No note','无备注')}</b>${!s.zh&&en?'<p>'+esc(en)+'</p>':''}</div>`;
const origin=()=>!desk.manual&&pack.plan.source===desk.source;
const current=()=>origin()?ordered(pack.plan.cards):ordered(desk.rows.map(r=>priority(r,null)));
const chosenDraft=()=>s.revision==null?s.draft:s.history[s.revision].draft;
const limitSelect=(id,value,n)=>`<select id="${id}" aria-label="${tr('Question budget','最多追问几条')}">${Array.from({length:n},(_,i)=>option(i+1,i+1,i+1===value)).join('')}</select>`;
const token=(x,word,nums)=>`<div class="signalChip"><span>${word}</span><b>+${x}</b><small>${esc(nums)}</small></div>`;
const qWord=q=>!q?tr('No reply','无回答'):!q.copied?tr('Quote rejected','引文未通过'):q.flag?tr('Ask','待问'):tr('Settled','明确');
function signals(c,state){
 const h=c.hints;
 const short=h.doubt||h.closed||h.signal||h.positive||tr('No cue','未命中');
 return `<div class="signalChips ${state?'':'single'}">${state?token(4*c.scores.first,tr('First read','首轮'),c.ok?noteType(state):tr('Not supported','依据不足')):''}${c.q?token(3*c.scores.question,tr('Follow-up','追问'),qWord(c.q)):''}
 ${token(c.scores.words,tr('Cues','疑问规则'),short)}</div>`;
}
const ruleHelp=()=>tr('A doubtful phrase gets 4 points, or 2 if the note also contains a resolution. With neither doubt, a positive cue nor a conflict, it gets 1. Otherwise it gets 0.','疑问词计 4 分，同时出现澄清词则计 2 分。未见疑问、正向线索或冲突时计 1 分，其余计 0 分。');
function explain(c,r,first,second){
 return `<div class="notice">${icon('info',17)}<p>${tr('Priority only. Ties use notebook order.','分值只决定先问谁，同分按原始行序。')} ${first?tr('A valid copied uncertainty adds 4 on the first read and 3 on the follow-up.','逐字摘录通过后，首问判为存疑加 4 分，追问判为待问加 3 分。'):''} ${ruleHelp()}</p></div>
 ${quoteBlock(r,r.en)}
 ${signals(c,first?r.state:null)}
 ${first?`<h3>${tr('First read','首轮判断')} · ${first.ms} ms</h3>${code(first.raw)}`:''}
 ${second?`<h3>${tr('Does the recorder need to clarify?','需要记录人补充吗？')} · ${second.ms} ms</h3>${code(second.raw)}
 ${c.q&&!c.q.copied?`<p class="notice warn">${tr('This reply failed the verbatim quote check. Its follow-up points are zero. The row stays in the list.','本条回答未通过逐字引用核对，追问不给分，记录仍然保留。')}</p>`:''}`:''}
 <details><summary>${tr('Cues & local calls','规则线索与本机调用')}</summary>${code({hints:c.hints,first,second})}</details>`;
}
const askHead=(c,i)=>`<span class="mono">${String(i+1).padStart(2,'0')}</span><b>${esc(c.id)}</b>`;
function actualRow(c){
 const i=desk.rows.findIndex(x=>x.id===c.id);
 const row=desk.rows[i];
 return {i,row,d:chosenDraft().items[i],en:desk.demo?gloss[i]:''};
}
const promptFor=(c,row)=>witnessPrompt(row,phrasing(c.topic,row.note));
function printQuestions(list,log=false){
 const el=document.createElement('article');
 el.id='printSheet';
 el.innerHTML=`<h2>Before the Fit · ${log?tr('Partner replies','同伴核实单'):tr('Ask the recorder','追问记录人')}</h2>
 <p>${demoText()} · ${desk.csv.slice(0,12)} · ${log?tr('Check each reply against its original before deciding.','先对照原始记录和同伴答复，另作取舍。'):tr('Question prompts are templates. Write what was actually confirmed beside each original.','问句为提示模板。请结合原文追问，记下实际核实的内容。')}</p>
 ${list.map((c,j)=>{
   const {row,en}=actualRow(c);
   return `<div class="questionSlip"><strong>${j+1}. ${esc(c.id)} &nbsp; ${esc(row.length||'—')} mm · ${esc(row.cycles||'—')} × T · ${esc(row.seconds||'—')} s</strong>
    <p lang="zh">${esc(row.note)}</p>${en&&!s.zh?'<p>'+esc(en)+'</p>':''}<div>${esc(promptFor(c,row))}</div>
    ${witnessNote(c.id)||`<div class="answerLine">${tr('Reply','核实结果')}</div>`}</div>`;
 }).join('')}`;
 document.body.appendChild(el);close();try{window.print()}finally{el.remove()}
}
export function askPage(){
 if(archiveCycles(desk))return renderHeader(tr('No recorder notes here','这里没有记录人备注'),tr('This file contains only timing evidence derived from public camera data. You can still check the original samples.','这份表里只有从公开摄像轨迹提取的计时依据，可以核对原始采样行。'))+`<div class="buttonrow">${button('to:bench',tr('View traces','查看轨迹'),'btn primary')}${button('to:notes',tr('Notebook','返回记录本'),'btn light')}${button('to:queue',tr('Synthetic ranking test','模拟排序试验'),'btn light')}</div>`;
 const all=current(),n=Math.min(s.askLimit,all.length),list=all.slice(0,n);
 const c=all.find(x=>x.id===s.askId)||all[0],rank=all.indexOf(c)+1;
 const {i,row,d,en}=actualRow(c);
 const isModel=origin(),full=isModel&&pack.plan.full;
 const tie=all.filter(x=>x.scores.stack===list.at(-1).scores.stack).length;
 const cutoff=all[n]?.scores.stack===list.at(-1).scores.stack;
 return renderHeader(tr('What should I <span class="inkMark">ask first?</span>','同伴就要走了，<span class="inkMark">先问哪条？</span>'),
   tr('Write down what your partner says. Decide which runs to keep in the notebook.','趁同伴还在，问清疑点，记下原话。回到记录本再决定是否采纳。'),
   `<div class="buttonrow">${button('to:queue',icon('bars',16)+tr('Test the ranking','查看排序实测'),'btn light')}${button('print-questions',icon('file',16)+tr('Print top '+n,'打印前 '+n+' 条'),'btn primary')}</div>`)+`
 <div class="spread askGrid">
  <section class="paper">
   <div class="cardHeader">${eyebrow(demoText())}<label class="limitPill">${tr('Ask','先问')} ${limitSelect('askLimit',n,Math.min(30,all.length))} / ${all.length}</label></div>
   <div class="askRows">${list.map((k,j)=>{
    const {row:r,en:english}=actualRow(k);
    return button('ask-row:'+k.id,askHead(k,j)+`<span>${esc(!s.zh&&english?english:r.note)||tr('No note','无备注')}${witnessBadge(k.id)}</span>${icon('next',14)}`,'askRow'+(k.id===c.id?' active':''),'aria-pressed="'+(k.id===c.id)+'"');
   }).join('')}</div>
   <p class="micro askRule">${cutoff?tr('The last spot is tied across '+tie+' notes. Earlier rows go first.','截止处有 '+tie+' 条同分，按原始行序排列。'):tr('Ties follow notebook order.','同分按记录本顺序排列。')} ${tr('Every row is still available.','所有记录都保留。')}</p>
   <div class="buttonrow">${button('full-rank',icon('list',15)+tr('Browse all ','查看全部 ')+all.length,'link')}${button('to:notes',tr('Notebook','返回记录本')+icon('arrow',15),'link')}</div>
   ${witnessShelf()}
  </section>
  <section class="instrument askDetail">
   <div class="cardHeader">${eyebrow(tr('Rank ','排位 ')+rank+' / '+all.length+' · '+esc(row.id)+(rank>n?tr(' · Outside list',' · 清单外'):''))}${chip(choiceWord(d.choice),d.choice==='use'?'green':d.choice==='open'?'':'orange')}</div>
   ${quoteBlock(row,en)}
   <div class="promptBox">${eyebrow(tr('Suggested wording · template','建议问法 · 模板'))}<h3>${esc(promptFor(c,row))}</h3>${witnessEditor(c.id)}</div>
   ${signals(c,isModel?row.state:null)}
   <div class="buttonrow">${button('ask-explain',tr('Why here?','为什么排在这里？')+icon('next',14),'link')}
   ${button('ask-open:'+c.id,tr('Review ','核对 ')+esc(c.id)+icon('arrow',15),'btn primary')}</div>
  </section>
 </div>
 <div class="belowRow"><span>${icon('info',16)} ${full?tr('Two recorded Spark calls + cues. Points set order only.','两次星火实机回答加疑问规则。分数只用于排序。'):isModel?tr('Earlier capture · first reading and cues only.','旧版记录仅使用首轮与疑问规则。'):tr('This CSV uses Chinese rules only. No Spark call or upload.','这份 CSV 仅使用中文规则，不调用星火，不上传。')}</span>
 <div class="buttonrow">${isModel?button('ask-source',tr('Run details','运行记录'),'link'):''}${button('to:queue',tr('Compare rankings','对照排序')+icon('arrow',14),'link')}</div></div>`;
}

const target=r=>r.reference.label==='uncertain';
const rowBy=id=>items.find(r=>r.id===id);
function selection(batch,budget){
 const picks=method=>batch.results[method].order.slice(0,budget);
 const stack=picks('stack'),words=picks('words');
 const hits=a=>a.map(rowBy).filter(target).length;
 return {stack,words,s:hits(stack),w:hits(words),miss:items.filter(x=>x.reference.batch===batch.batch&&target(x)&&!stack.includes(x.id))};
}
function bar(method,name,budget){
 const hits=stats.totals[method].hitAt[budget-1];
 return `<div class="scoreBar ${method}"><span>${name}</span><div><i style="width:${hits/30*100}%"></i></div><b>${hits}</b></div>`;
}
function testState(){
 const batch=stats.perBatch.find(x=>x.batch===s.batch),selectionNow=selection(batch,s.budget);
 const order=batch.results.stack.order;
 const q=rowBy(order.includes(s.questionId)?s.questionId:selectionNow.stack.find(x=>!selectionNow.words.includes(x))||order[0]);
 return {batch,order,q,...selectionNow};
}
function rowStrip(list,active,first){
 return `<div class="rankStrip"><span>${first?tr('Combined','组合'):tr('Cues only','仅规则')}</span><div>${list.map(id=>{
  const good=target(rowBy(id));return button('question:'+id,(good?icon('check',13):icon('minus',13))+id,'stepTag '+(good?'hit':'off')+(active===id?' selected':''),'aria-pressed="'+(active===id)+'"')
 }).join('')}</div></div>`;
}
function pickedStatus(yes,needs){
 return needs?(yes?tr('Found','命中'):tr('Outside list','未入选')):(yes?tr('Slot spent','占用名额'):tr('Outside','排在后面'));
}
export function queuePage(){
 const b=s.budget,{q,batch,stack,words,s:a,w,order}=testState();
 const selected=stats.perBatch.map(x=>selection(x,b)),missed=selected.flatMap(x=>x.miss);
 const found=stats.totals.stack.hitAt[b-1],rule=stats.totals.words.hitAt[b-1];
 const count=(f)=>selected.filter(x=>f(x.s,x.w)).length;
 const cap=stats.perBatch.reduce((sum,x)=>sum+Math.min(x.need,b),0);
 const took=stack.includes(q.id),wanted=target(q);
 return renderHeader(tr('Only time for <span class="inkMark">'+(b===1?'one':b===3?'three':b)+'</span> '+(b===1?'question?':'questions?'),'每页只够问 <span class="inkMark">'+b+' 条</span>，能找到多少？'),
   tr('Ten synthetic pages of 12 notes. Find the 30 unresolved cases. A known mistake already has an answer.','10 页模拟记录，每页 12 条。目标是找出 30 条还需追问的记录。已经确认的失误不算待问。'),
   `<div class="buttonrow">${button('to:study',tr('Earlier tests','前期评测'),'btn light')}${button('to:ask',tr('Try it','使用追问单')+icon('arrow',16),'btn primary')}</div>`)+`
 <div class="spread queueGrid">
  <section class="paper">
   <div class="cardHeader">${eyebrow(tr('Found out of 30','找到多少条 · 共 30 条'))}<label class="limitPill">${tr('Per page','每页名额')} ${limitSelect('budget',b,12)}</label></div>
   <div class="budgetPick">${Array.from({length:12},(_,i)=>button('budget:'+(i+1),i+1,'budgetKey'+(b===i+1?' current':i<b?' inside':''),'aria-pressed="'+(b===i+1)+'"')).join('')}</div>
   <div class="scoreHead"><span><strong>${found}</strong> / 30</span><div>${b===3?tr('Fixed test','事先约定'):tr('Explore','调整名额')} · ${b*10} ${tr('slots','个名额')}<br>${tr('At most ','最多命中 ')}${cap}</div></div>
   <div class="scoreBoard">${Object.entries(labels()).map(([key,title])=>bar(key,title,b)).join('')}</div>
   <p class="matchLine">${tr('Against doubt cues by page','与专门疑问规则逐页对照')} · <b>${count((x,y)=>x>y)} ${tr(count((x,y)=>x>y)===1?'win':'wins','胜')} / ${count((x,y)=>x===y)} ${tr(count((x,y)=>x===y)===1?'tie':'ties','平')} / ${count((x,y)=>x<y)} ${tr(count((x,y)=>x<y)===1?'loss':'losses','负')}</b></p>
   <p class="micro">${tr('The combined list finds '+found+' of 30 unresolved notes. Cues alone find '+rule+'. Ties follow the original order.','共 30 条待问记录。组合排序找到 '+found+' 条，只用专项规则找到 '+rule+' 条。同分按原始行序。')}</p>
   <div class="buttonrow">${button('queue-method',tr('Method & costs','方法与成本')+icon('next',14),'link')}${href(planLink,tr('Plan before run','运行前公布的计划'))}</div>
   ${b!==3?button('budget:3',icon('reset',13)+tr('Reset to 3','恢复每页 3 条'),'link resetBudget'):''}
  </section>
  <section class="instrument queueInspect">
   <div class="cardHeader"><label>${tr('Page','清单')} <select id="batch">${stats.perBatch.map(x=>option(x.batch,x.batch,x.batch===s.batch)).join('')}</select></label><div class="buttonrow">${button('show-loss',tr('L03 · Preview','L03 · 预览'),'link')}${button('show-win',tr('L05 · Gesture','L05 · 手势'),'link')}</div></div>
   <div class="pageOutcome">${tr('Found ','命中 ')}<b>${a} vs ${w}</b> · ${batch.need} ${tr('needed a question','条需要追问')}</div>
   ${rowStrip(stack,q.id,true)}${rowStrip(words,q.id,false)}
   <div class="questionCard">
    <div class="cardHeader"><select id="questionId" aria-label="${tr('All twelve notes','本页全部 12 条')}">${order.map((id,i)=>option(id,id+' · #'+(i+1),q.id===id)).join('')}</select>
     <div>${chip(pickedStatus(took,wanted),took===wanted?'green':'orange')} ${chip(tr('Key','参考')+' · '+noteType(q.reference.label))}</div></div>
    ${quoteBlock(q,q.en)}${signals(q,q.state)}
    <div class="buttonrow">${button('q-data',tr('Read both replies','两次回答与依据')+icon('next',14),'link')}
    ${q.id==='Q036'||q.id==='Q031'?button('question:'+(q.id==='Q036'?'Q031':'Q036'),tr('Compare ','对照 ')+(q.id==='Q036'?'Q031':'Q036'),'link'):''}</div>
   </div>
   <div class="queueMiss"><span>${tr('Still to ask','其余待问')} · ${missed.length}</span>${missed.map(t=>button('question:'+t.id,t.id,'stepTag'+(q.id===t.id?' active':''))).join('')}</div>
  </section>
 </div>
 <div class="belowRow"><span>${tr('Synthetic Chinese notes, AI reference labels. This tests ranking only.','模拟中文记录，AI 参考标签。这里只评估追问顺序。')}</span><div class="buttonrow">${button('question:Q002',tr('Check a quote','核对引文'),'link')}${button('queue-download',icon('down',14)+tr('Results','结果'),'link')}${href(repo+'/tree/main/field/queue',tr('Run files','原始材料'))}</div></div>`;
}
function method(){
 const time=stats.latency[0],r=stats.repeat;
 modal(tr('What was tested?','测的是什么？'),`
  <p>${tr('The model read one Chinese note at a time. It saw no numbers from the worksheet, answer labels, English translations or neighboring rows. Both reads used the same local Spark 1.7B checkpoint. The key never enters the ordering.','星火每次只读一条中文备注，不会看到表格数值、答案、英译或邻行。两问用的是同一个本机星火 1.7B 模型。排序不接触答案。')}</p>
  <h3>${tr('What earns priority?','优先级怎么算？')}</h3>
  <p>${tr('A first answer of uncertain adds 4, a follow-up of 待问 adds 3. Both need a verbatim quote. One follow-up on Q002 failed this check.','首问回答存疑加 4 分，追问回答待问加 3 分。两问都要求逐字引用。Q002 的追问没有通过。')} ${ruleHelp()}</p>
  <p>${tr('Sort each page separately. Equal scores keep source order. With random tie breaking the expected totals at three are 22.00 combined and 16.57 for doubt cues. The most any method can find at three is 27 because some pages have four unresolved notes.','每页单独排序，同分按记录原序。若同分随机，每页三条时组合的期望命中为 22.00，疑问规则为 16.57。有些页要问四条，因此每页三条最多命中 27 条。')}</p>
  <h3>${tr('Cost of the second question','第二问的代价')}</h3>
  <p>${tr('Two full runs of ','两轮实测，每轮 ')}${r.requests} ${tr('requests. First-run request totals','次调用。第一轮请求耗时合计')} · ${number(time.first.total/1000,3)} s + ${number(time.clarify.total/1000,3)} s. ${tr('The recorded replies and rankings repeated on this machine. This does not measure time saved by people.','这台设备的两轮可见回答与排序相同。未测人能节省多少时间。')}</p>
  <h3>${tr('One later cost experiment','事后成本实验')}</h3>
  <p>${tr('When even three extra points could no longer reach the third-place score, the local runner skipped the remaining follow-ups. With 120 first reads and 41 follow-ups it matched the original top three and all cutoff ties on every page. Its 161 request timings add to 37.887 seconds, versus 56.108 for all 240 in run one. Only this shortlist was tested.','剩余记录即使多加 3 分也追不到第三名时，就停止追问。一次本机实测用了 120 次首问和 41 次追问。各页前三与截止同分名单都没变。161 次请求计时合计 37.887 秒，原首轮 240 次合计 56.108 秒。这里只验证这批清单的前三。')} ${href(repo+'/blob/main/field/queue/SPARSE.md',tr('Separate run','单独实测'))}</p>
  <h3>${tr('Limits','边界')}</h3>
  <p>${tr('We developed the method on older examples. A separate context of the same AI system wrote the new notes and labels. No human judgments or live classroom data were used. Only three slots per page was the primary endpoint.','方法在旧样例上开发。同一 AI 系统的隔离上下文编写新题和参考标签。没有使用真人判断或真实课堂数据。主要指标预先固定为每页三个名额。')}</p>
  <div class="buttonrow">${href(planLink,tr('Dated plan','已发布计划'))}${href(repo+'/blob/main/field/queue/PROTOCOL.md',tr('Full protocol','完整方案'))}${button('close',tr('Back','返回'),'btn primary')}</div>`);
}
function reveal(q){
 const w=q.reference.label;
 modal(q.id+' · '+noteType(w),`<p lang="zh">${esc(q.reference.reason)}</p>
 ${explain(q,{...q},q.first,q.second)}
 <p>${tr('Chinese text was the input. The English gloss is for display only. “Settled” includes both an established problem and a supported normal run.','中文原文是模型输入，英译只供阅读。“明确”既可能是已确认异常，也可能是已澄清可用。')}</p>
 <div class="modalActions">${button('close',tr('Back','返回'),'btn primary')}</div>`);
}
function focusDetail(el){
 if(matchMedia('(max-width:910px)').matches)$(el)?.scrollIntoView({block:'nearest'});
}
export function queryChange(id,value){
 if(id==='askLimit'){s.askLimit=Number(value);s.askId=null}
 else if(id==='budget'){s.budget=Number(value);s.questionId=null}
 else if(id==='batch'){s.batch=value;s.questionId=null}
 else if(id==='questionId'){s.questionId=value}
 else return;
 s.render();$('#'+id)?.focus({preventScroll:true});
}
export async function queryAction(a,id){
 if(s.view==='queue'){
  if(a==='queue-method')return method();
  if(a==='queue-download')return saveJSON('summary.json',stats);
  if(a==='q-data')return reveal(testState().q);
  if(a==='budget'){queryChange('budget',id);say($('.scoreHead').textContent);return}
  if(a==='show-win'||a==='show-loss'){s.budget=3;id=a==='show-win'?'Q058':'Q036'}
  if(id&&rowBy(id)){s.batch=rowBy(id).reference.batch;s.questionId=id;s.render();focusDetail('.questionCard')}
  return;
 }
 const all=current(),n=Math.min(s.askLimit,all.length),c=all.find(x=>x.id===s.askId)||all[0];
 if(a==='print-questions')return printQuestions(all.slice(0,n));
 if(a==='witness-print')return printQuestions(all.filter(k=>hasReply(k.id)),true);
 if(a==='witness-row')a='ask-row';
 if(a.startsWith('witness-')){
   const {row,en}=actualRow(c);
   return witnessAction(a,id,row,promptFor(c,row),en);
 }
 if(a==='ask-source'&&origin())return modal(tr('Notebook binding','记录本来源'),code({source:desk.source,csv:desk.csv,followUpSeal:pack.plan.signature,model:desk.env.weights,harness:desk.env.harness}));
 if(a==='full-rank'){
  return modal(tr('All rows in priority order','全部记录 · 按追问优先级'),`<p>${tr('Select any row. These points only set the order.','点任意一条查看。分数只决定先后顺序。')}</p>
  <div class="tableClip"><table><thead><tr><th>#</th><th>ID</th><th>${tr('Points','分值')}</th><th>${tr('Note','原文')}</th></tr></thead>
  <tbody>${all.map((k,i)=>`<tr><td>${i+1}</td><td>${button('ask-row:'+k.id,esc(k.id),'link mono')}</td><td>${k.scores.stack}</td><td lang="zh">${esc(actualRow(k).row.note)}</td></tr>`).join('')}</tbody></table></div>`,true);
 }
 if(a==='ask-row'){close();s.askId=id;s.render();focusDetail('.askDetail');return}
 if(a==='ask-open'){
  s.view='notes';s.render(true);await noteAction('open',id);return;
 }
 if(a==='ask-explain'){
  const {row,en}=actualRow(c);
  modal(esc(c.id)+' · '+c.scores.stack+' '+tr('points','分'),explain(c,{...row,en},origin()?row.response:null,c.response)+
  `<p>${tr('Questions are fixed templates selected by a text rule. Check their relevance against the note before asking.','问句来自文字规则匹配的固定模板，使用前请对照备注确认是否合适。')}</p><div class="modalActions">${button('close',tr('Back','返回'),'btn primary')}</div>`);
 }
}
