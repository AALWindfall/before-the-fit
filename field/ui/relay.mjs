// This exercise always uses a fresh copy of the public record. It never reads the active notebook.
import {state as s,pack,lesson,tr,esc,button,icon,number,chip,modal,href,eyebrow,code,repo,saveJSON,say,$,choiceWord,noteType,stateName} from './base.mjs';
import {exchangeButtons} from './transfer.mjs';
import {returnAction,resumeReply} from './return.mjs';
import {comparePlans,otherChoice} from '../relay/exercise.mjs';
import {issuePlan,makeReply,receive} from '../relay/link.mjs';
import trainingReply from '../relay/example/Reply.json';
import {gloss} from './gloss.mjs';

const short=p=>p.key.slice(0,8).toUpperCase();
const lengths=p=>p.slots.map(x=>x.length).join(' · ');
const route=path=>repo+'/tree/main/field/'+path;
const title=()=>tr('Can we take this reply?','能收这张回单吗？');
const original=()=>pack.decisions.at(-1);
const types=['count','lengths','fit','same'];
const category=g=>({
 count:tr('Repeat count changes','补测次数变了'),
 lengths:tr('Same count, different lengths','次数相同，摆长变了'),
 fit:tr('Same lengths, different g','清单相同，g 变了'),
 same:tr('Even g stays the same','连 g 都相同')
})[g];
let data,failed=false,loading=false,attempted=false;
export async function prepareRelay(){
 if(data||loading||failed)return;
 loading=true;
 try{
  data=await comparePlans(lesson,pack.decisions,trainingReply);
 }catch{failed=true}finally{loading=false}
 if(s.view==='relay')s.render();
}
function originalRow(row,i){
 const current=row.note.split('，');
 const word=s.zh?esc(current[0])+'，<mark>'+esc(current[1])+'</mark>，'+esc(current.slice(2).join('，')):
   esc(gloss[i]).replace(/No contact this time\.|grazed it on this run\./g,m=>'<mark>'+m+'</mark>');
 return `<div class="relayNote"><span class="trialID">${row.id}</span><div>
  <p>${word}</p>${s.zh?'':'<span lang="zh">'+esc(row.note)+'</span>'}</div>
  <div class="timeProof"><strong>${row.seconds} s</strong>
  ${button('relay-spark:'+row.id,icon('spark',13)+noteType(row.state),'link','aria-label="Spark · '+row.id+' · '+noteType(row.state)+'"')}</div></div>`;
}
const kept=snap=>snap.draft.items.find(item=>['A1','A2'].includes(item.id)&&item.choice==='use').id;
function tally(){
 const {plan,alternate,original:a,changed:b}=data;
 const line=(name,snap,p)=>`<div><span>${name}</span><b>${kept(snap)}</b>
  <strong>${number(snap.result.g,6)}</strong><span>${lengths(p)}</span></div>`;
 return `<div class="relayTable" role="group" aria-label="${tr('Two sealed copies','两份封存记录')}">
  <div><span>${tr('Review','记录')}</span><span>${tr('Kept','采纳')}</span><span>g · m/s²</span><span>${tr('Repeats','补测')} · mm</span></div>
  ${line(tr('Original','原单'),a,plan)}
  ${line(tr('Swapped','另一单'),b,alternate)}</div>`;
}
function paper(){
 return `<section class="paper relayPaper">
 <div class="cardHeader">${eyebrow(tr('Two notes · 350 mm · 20 cycles','两条备注 · 350 mm · 20 周期'))}${chip(tr('Simulation','模拟记录'))}</div>
 <div class="relaySparkTag">${tr('Local Spark 1.7B · select a verdict to inspect','星火 1.7B 本机回放 · 点判断看原文')}</div>
 <div class="relayScript">${lesson.rows.slice(0,2).map(originalRow).join('')}</div>
 ${tally()}
 <div class="relayPaperFoot"><span>${icon('check',16)} ${tr('All six mean T² values match','六组 T² 的均值完全相同')}</span>
  ${button('relay-means',tr('See calculations','看计算')+icon('next',14),'link')}</div></section>`;
}
function checker(){
 const {plan,alternate}=data;
 const row=(name,p,tag)=>`<div class="keyItem"><span>${name}</span><strong>${short(p)}</strong><small>${tag}</small></div>`;
 return `<section class="relayDesk ${attempted?'refused':''}">
  <div class="cardHeader">${eyebrow(tr('Return check','回单核对'))}${icon('lock',20)}</div>
  <div class="keyPair">
  ${row(tr('Expected','应收'),plan,tr('Kept A1','采纳 A1'))}
  ${row(tr('Received','实收'),alternate,tr('Kept A2','采纳 A2'))}
  </div>
  <div class="relayStatus" role="status">
   <h2>${attempted?tr('Wrong sheet. Zero rows added.','串单了，一条也没导入。'):tr('Same numbers. Same origin?','读数相同，来源呢？')}</h2>
   <p>${attempted?tr('This reply belongs to the review that kept A2. The code checks the saved choices behind the sheet.','收到的回单对应采纳 A2 的那一份。核对码能查到补测单背后的取舍记录。'):tr('Your partner returned all three readings. Try importing the reply made for the other review.','搭档发回了三条读数，但用的是另一张补测单。试着把它导入原单。')}</p>
  </div>
  <div class="relayButtons">${attempted?button('return-exercise',tr('Read matching reply','接收正确回单')+icon('arrow',17),'btn relayPrimary')+
    button('relay-again',icon('reset',15)+tr('Reset','重试'),'link'):
    button('relay-try',icon('flip',17)+tr('Try the other reply','试收另一单的回执'),'btn relayPrimary')+
    button('return-exercise',tr('Matching reply','正确回单')+icon('next',14),'link')}</div>
  </section>`;
}
export function relayPage(){
 if(failed)return `<p class="notice warn">${tr('The example could not be verified. Use HTTPS or open the downloaded page locally.','示例核对未通过，请使用 HTTPS 或打开下载的本地页面。')}</p>`;
 if(!data)return `<p class="notice" role="status">${tr('Checking both sealed copies…','正在核对两份封存记录…')}</p>`;
 return `<div class="heading relayHead"><div>
  <h1>${tr('Even <i>g</i> matches. ','连 <i>g</i> 都一样，')}<span class="inkMark">${title()}</span></h1>
  <p>${tr('Both runs took 23.74 seconds. Only one touched the stand. Swap the decisions and check what comes back.','两次都是 23.74 秒，只有一次蹭了支架。把两次取舍互换，看看收到的补测回单。')}</p>
 </div>${button('to:start',tr('Read the two notes','先试一题')+icon('arrow',15),'btn light')}</div>
 <div class="spread relayGrid">${paper()}${checker()}</div>
 <div class="relayTransfer"><div><h3>${tr('Take it to a phone','换手机试一遍')}</h3>
  <p>${tr('Send only the blank plan. Review the returned times before they count.','只发空白补测单，收回读数后逐条核对。')}</p></div>
  <div class="buttonrow">${resumeReply(original())}${exchangeButtons()}</div>
 </div>
 <div class="belowRow relayLinks">
  <div class="buttonrow">${button('relay-grid',icon('sheet',16)+tr('Explore 195 swaps','查看 195 种调换'),'link') }
  ${button('relay-dispatch',icon('file',16)+tr('4 Harness receipts','4 次 Harness 回执'),'link')}</div>
  <div class="buttonrow">${href((location.protocol==='file:'&&/\/index\.html$/i.test(location.pathname)?'./':'https://aalwindfall.github.io/before-the-fit/')+'handoff.html'+(s.zh?'?lang=zh':''),tr('Follow 36.98 s','追踪 36.98 秒'))}${button('local-files',tr('Use my CSV','用自己的 CSV'),'link')}${button('to:proof',tr('Check a workbook','核对交接表'),'link')}
  ${href(route('relay'),tr('Reproduce','复跑'))}</div>
 </div>`;
}
function means(){
 const {plan,alternate,original:a,changed:b}=data;
 const rows=a.result.points.map((r,i)=>`<tr><td>${r.mm}</td><td>${r.n}</td><td>${r.meanT2}</td><td>${b.result.points[i].meanT2}</td></tr>`).join('');
 const key=(p,snap)=>`<div class="stamp"><b>V${snap.revision} · ${tr('Keep','采纳')} ${kept(snap)}</b><div class="mono tiny">${p.key}</div></div>`;
 modal(tr('Follow the two calculations','逐组复算'),`<p>${tr('Each 350 mm reading contributes the same (23.74 / 20)² to its group. Only the notebook entry behind that term has changed.','两次在 350 mm 组里贡献的都是 (23.74 / 20)²。改变的是这个数对应的原始记录。')}</p>
 <div class="tableClip"><table><thead><tr><th>mm</th><th>n</th><th>A1 · T² (s²)</th><th>A2 · T² (s²)</th></tr></thead><tbody>${rows}</tbody></table></div>
 <p>${tr('Same six points. Fit each group with equal weight and a free intercept.','六个点相同。对各组等权、带截距拟合。')} g = ${a.result.g} m/s²</p>
 <h3>${tr('Full plan codes','完整补测单核对码')}</h3>${key(plan,a)}${key(alternate,b)}
 <p class="micro">${tr('Both copies are revision 1. The code binds the blanks to a saved review. Confirm the sender and the physical readings separately.','两张单都是第 1 版。核对码把空白任务与原复核记录对应起来。发件人和原始读数还需另行确认。')}</p>
 <div class="buttonrow">${button('relay-grid',tr('Explore all pairs','查看全部组合'),'btn light')}${button('close',tr('Back','返回'),'btn primary')}</div>`,true);
}
function readOriginal(id){
 const row=lesson.rows.find(r=>r.id===id);
 if(!row||!['A1','A2'].includes(id))return;
 const r=row.response,v=JSON.parse(r.raw);
 if(!row.note.includes(v.quote)||row.state!==v.state)throw Error('Missing quotation');
 modal(stateName()+' · '+id,`<div class="caseQuote"><b lang="zh">${esc(row.note)}</b>
 ${s.zh?'':'<p>'+esc(gloss[id==='A1'?0:1])+'</p>'}</div>
 <h3>${tr('Current run','本次测量')} · ${noteType(row.state)} · ${r.ms} ms</h3>
 ${code(v)}
 <p>${tr('Spark saw the Chinese note only. Its quote matches the source. The review kept A1 because only A2 reports contact on this run.','星火只读到了中文备注，引文逐字匹配。演示记录采纳 A1，因为只有 A2 提到摆球这一次碰到了支架。')}</p>
 <details><summary>${tr('Local request record','本地调用记录')}</summary>${code(r)}${code(lesson.env)}</details>
 <div class="buttonrow">${button('relay-spark:'+(id==='A1'?'A2':'A1'),tr('See the other note','看另一条'),'btn light')}${button('close',tr('Back to handoff','返回交接演练'),'btn primary')}</div>`);
}
function dispatch(){
 const report=pack.dispatch;
 const labels=[
  tr('Reverse order','倒序回传'),tr('Change only the reason for holding A2','仅改 A2 的暂缓理由'),
  tr('Swap two times and regenerate the reply','交换两个秒数，重新生成回单'),tr('Restore original','恢复原单')
 ];
 modal(tr('Four read-only runs','四次只读核对'),`<p>${tr('On the laptop, the official SparkACEHarness executor ran our checker against five files, including a previously reviewed workbook. It approved five reads and recorded no writes per run.','在本机，官方 SparkACEHarness 执行器调用本项目的核对程序。每次授权只读五份文件，包括已复核的工作簿，未记入任何写操作。')}</p>
  <div class="tableClip"><table><thead><tr><th>${tr('Input','输入')}</th><th>${tr('Result','核对结果')}</th><th>Trials</th></tr></thead><tbody>
  ${report.runs.map((r,i)=>`<tr><td>${labels[i]}</td><td class="mono">${r.result.status}</td><td>${r.result.differences.map(x=>x.cell.split('!')[1]).join(' / ')||'—'}</td></tr>`).join('')}</tbody></table></div>
  <p class="micro">${tr('The first reading, R003 at 36.98 s, lands in Trials!D37. R001 at 26.93 s lands in D35. The second run keeps A1 and still holds A2. The third uses the correct plan. Only the reviewed export reveals which times moved.','倒序回单第一条 R003 的 36.98 秒落到 Trials!D37。R001 的 26.93 秒落到 D35。第二次仍采纳 A1、暂缓 A2。第三次的补测单匹配，和已复核的导出件逐项对照才能查出两处秒数调换。')}</p>
  <div class="buttonrow">${button('relay-receipt',icon('down')+'dispatch-receipt.json','btn primary')}${href(route('dispatch'),tr('Replay the check','复跑核对'))}</div>
  ${report.runs.map((r,i)=>`<details><summary>0${i+1} · ${labels[i]}</summary>${code(r)}</details>`).join('')}`,true);
}
function grid(){
 const {pairs,groups,swaps,validOrders,reviewPatterns}=pack.controls;
 const kept=[...new Set(pairs.map(p=>p[0]))],held=[...new Set(pairs.map(p=>p[1]))];
 const cell=(a,b)=>{
   const kind=pairs.find(([x,y])=>x===a&&y===b)[2];
   return button('relay-pair:'+a+'-'+b,types.indexOf(kind)+1,'swapCell '+kind,'aria-pressed="false" aria-label="'+a+' ↔ '+b+' · '+category(kind)+'"');
 };
 modal(tr('Try any of 195 swaps','任选一种调换'),`<p>${tr('Swap a kept run (left) with a held run (top). Each square shows the first difference from the original review. Pick one to recompute it here.','将左侧一条采纳记录与上方一条暂缓记录互换。方格标出与原单的首个差异。点任一格即可现场复算。')}</p>
  <div class="swapLegend">${types.map((k,i)=>`<span><b class="swapCell ${k}">${i+1}</b>${category(k)} · <b>${groups[k]}</b></span>`).join('')}</div>
  <div class="swapWorkspace"><div class="swapScroll" tabindex="0"><div class="swapMatrix"><span>↕</span>${held.map(id=>'<b>'+id+'</b>').join('')}${kept.map(a=>'<b>'+a+'</b>'+held.map(b=>cell(a,b)).join('')).join('')}</div></div>
   <div id="pairResult" aria-live="polite"></div></div>
  <p class="micro">${tr('All '+swaps+' alternate replies pass on their own sheets and fail on the original. One simulated notebook. The three original tasks also cover '+validOrders+' return orders and '+reviewPatterns+' sets of choices.','同一份模拟记录本。'+swaps+' 份回单在各自单上均通过，在原单上均被拦下。另核对了三项任务的 '+validOrders+' 种回传次序与 '+reviewPatterns+' 种取舍。')}</p>
  <div class="buttonrow">${href(route('relay'),tr('Test files','查看测试'))}${button('close',tr('Done','完成'),'btn primary')}</div>`,true);
 return calculatePair('A1-A2');
}
async function calculatePair(id){
 const [a,b]=id.split('-'),label=pack.controls.pairs.find(([x,y])=>x===a&&y===b)?.[2];
 if(!label)return;
 const view=$('#pairResult');
 if(!view)return;
 s.busy=true;
 try{
 const snap=await otherChoice(lesson,original(),a,b),p=await issuePlan(lesson,[snap]);
 const same=lengths(p)===lengths(data.plan);
 const kind=p.slots.length!==data.plan.slots.length?'count':!same?'lengths':snap.result.g!==original().result.g?'fit':'same';
 if(label!==kind)throw Error('Swap differs from replay');
 const packet=await makeReply(p,same?trainingReply.readings:p.slots.map(r=>({...r,cycles:'20',seconds:'30',note:''})).reverse());
 await receive(p,packet);
 let refused=false;
 try{await receive(data.plan,packet)}catch(e){if(e.code!=='otherPlan')throw e;refused=true}
 if(!refused)throw Error('Unexpected reply');
 if(view!==$('#pairResult'))return;
 document.querySelectorAll('.swapMatrix button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.act==='relay-pair:'+id)));
 const row=(id,pick)=>{
   const i=lesson.rows.findIndex(x=>x.id===id),r=lesson.rows[i];
   return `<p><strong>${id} · ${choiceWord(pick)} · ${r.seconds} s</strong><br>${esc(s.zh?r.note:gloss[i])}</p>`;
 };
 view.innerHTML=`<div class="eyebrow">${tr('Recomputed here','本页复算')}</div><h3>${category(kind)}</h3>
 ${row(a,'hold')}${row(b,'use')}
 <div class="swapAnswer"><b>g = ${number(snap.result.g,6)} m/s²</b><br>${lengths(p)} mm</div>
 <p>${tr('Own sheet','本单')} ${short(p)} · <b>${tr('Pass','通过')}</b><br>${tr('Original','原单')} ${short(data.plan)} · <b>${tr('Blocked','拦下')}</b></p>`;
 }finally{s.busy=false}
}
export async function relayAction(a,id){
 if(a.startsWith('return-'))return returnAction(a,id);
 if(!data)return;
 if(a==='relay-spark')return readOriginal(id);
 if(a==='relay-means')return means();
 if(a==='relay-dispatch')return dispatch();
 if(a==='relay-receipt')return saveJSON('dispatch-receipt.json',pack.dispatch);
 if(a==='relay-grid')return grid();
 if(a==='relay-pair')return calculatePair(id);
 if(a==='relay-again'||a==='relay-try'){
  if(a==='relay-try'){
   s.busy=true;
   try{
    await receive(data.plan,data.other);
    throw Error('Unexpected reply');
   }catch(e){if(e.code!=='otherPlan')throw e}finally{s.busy=false}
   if(s.view!=='relay')return;
  }
  attempted=a==='relay-try';s.render();say($('.relayStatus h2').textContent);
  $('.relayPrimary').focus({preventScroll:true});
  if(matchMedia('(max-width:910px)').matches)$('.relayDesk').scrollIntoView({block:'nearest'});
 }
}
