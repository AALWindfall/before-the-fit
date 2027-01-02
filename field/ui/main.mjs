import {state as s,pack,tr,esc,button,icon,modal,close,alertText,href,repo,$,code,eyebrow,chip,desk} from './base.mjs';
import {relayPage,relayAction,prepareRelay} from './relay.mjs';
import {notePage,noteAction,filesDialog} from './notes.mjs';
import {cameraPage,cameraAction,traceChange,selectRequest} from './camera.mjs';
import {studyPage,studyAction,studyChange} from './study.mjs';
import {countPage,countAction,countChange} from './counts.mjs';
import {startPage,startAction,proofPage,proofAction,runProof} from './lesson.mjs';
import {askPage,queuePage,queryAction,queryChange} from './questions.mjs';
import {windowPage,windowAction} from './windows.mjs';
import {assign} from '../review.mjs';
const hosted='https://aalwindfall.github.io/before-the-fit/';
const bundled=pack.desk.demo&&location.protocol==='file:'&&/\/index\.html$/i.test(location.pathname);
const player=(file,online=false)=>(bundled&&!online?'./':hosted)+file+'.html'+(s.zh?'?lang=zh':'');
const watch=()=>s.view==='relay'?href(player('handoff'),icon('play',14)+tr('Handoff 1:00','交接 1:00'),'textlink watch'):href(player('watch'),icon('play',14)+tr('Watch 2:31','演示 2:31'),'textlink watch');
const logo=`<svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#284bc5"/>
<g stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"><path d="M9 8h22M20 8l8 18M20 8l-7 17" /><path d="M9 28q10 8 22 0" stroke-dasharray="1.5 3"/><circle cx="13" cy="25" r="3.2"/></g><circle cx="28" cy="26" r="4.5" fill="#ffa26b"/></svg>`;
function heading(){
 const current=s.view==='bench'?'camera':['count','queue'].includes(s.view)?'study':['start','proof','relay'].includes(s.view)?'notes':s.view;
 const tabs=[['notes','book',tr('Notebook','记录本')],['ask','list',tr('Ask first','追问清单')],['camera','scope',tr('Traces','实测曲线')],['study','bars',tr('Tests','模型评测')]];
 return `<header><div class="headerInner">
 ${button('to:notes',logo+'<span>Before the Fit</span>','brand')}
 <nav aria-label="${tr('Sections','页面')}">${tabs.map(([key,ico,label])=>button('to:'+key,icon(ico,17)+label,'navBtn'+(current===key?' selected':''),current===key?'aria-current="page"':'')).join('')}</nav>
 <div class="headerTools">${watch()}${button('language',icon('earth',16)+tr('中文','EN'),'language','aria-label="'+tr('切换到中文','Switch to English')+'"') }${button('guide',icon('info',18)+'<span>'+tr('Guide','说明')+'</span>','guide','aria-label="'+tr('Guide','说明')+'"')}</div>
 </div></header>`;
}
function footer(){
 return `<footer><div>Before the Fit <span class="sep">/</span> ${(s.view==='bench'||desk.manual&&['notes','ask'].includes(s.view))?tr('Manual review','人工复核'):tr('Local Spark replay','本机星火推理回放')} <span class="sep">/</span> ${tr('No uploads','不上传数据')}</div><div class="buttonrow">
 ${button('sources',tr('Sources & credits','来源与署名'),'link') }${href(repo,tr('Code','源代码'))}</div></footer>`;
}
// Keep view changes inside this document. History carries a section name, never a note or a choice.
let shown=s.view,lang=s.zh;
function writeRoute(){
 const change=shown!==s.view;
 if(change||s.zh!==lang){
  const url=new URL(location.href);
  if(/^https?:$/.test(url.protocol)){
   if(s.zh)url.searchParams.set('lang','zh');else url.searchParams.delete('lang');
  }
  url.hash=s.view;
  try{history[change?'pushState':'replaceState'](null,'',url.href)}catch{}
  shown=s.view;lang=s.zh;
 }
}
function followRoute(){
 const key=location.hash.slice(1).toLowerCase();
 const next=['start','notes','camera','bench','ask','proof','relay','count','queue','study'].includes(key)?key:key==='u066'?'study':'notes';
 if(s.view===next)return;
 close();shown=s.view=next;render(true);
}
addEventListener('popstate',followRoute);
addEventListener('hashchange',followRoute);
function render(top=false){
 writeRoute();
 document.documentElement.lang=s.zh?'zh-Hans':'en';
 document.title='Before the Fit · '+({relay:tr('Verify a reply','核对回单'),start:tr('Try two notes','先试一题'),notes:tr('Pendulum notebook','单摆记录本'),bench:tr('Timing sheet','实测计时表'),ask:tr('Ask first','追问清单'),proof:tr('Workbook check','交接核对'),queue:tr('Three questions','追问评测'),study:tr('Model tests','模型评测'),count:tr('Counting','计数核实'),camera:tr('Real traces','实测轨迹')})[s.view];
 const body=s.view==='relay'?relayPage():s.view==='bench'?windowPage():s.view==='start'?startPage():s.view==='proof'?proofPage():s.view==='queue'?queuePage():s.view==='ask'?askPage():s.view==='count'?countPage():s.view==='camera'?cameraPage():s.view==='study'?studyPage():notePage();
 $('#app').innerHTML=heading()+`<main id="main" class="${s.view}">${body}</main>`+footer();
 if(s.view==='camera'){
    const area=$('.graphInset'),mark=$('.graphInset [data-act="event:'+s.event+'"] circle');
    if(mark&&area.scrollWidth>area.clientWidth){
      const pos=mark.getBoundingClientRect();
      area.scrollLeft=Math.max(0,pos.x+pos.width/2-area.getBoundingClientRect().x-area.clientWidth/2);
    }
 }
 if(s.view==='ask'){
  const list=$('.askRows'),item=$('.askRow.active');
  if(list&&item){
   const pos=item.getBoundingClientRect().bottom-list.getBoundingClientRect().bottom;
   if(pos>0)list.scrollTop+=pos+8;
  }
 }
 if(top)window.scrollTo(0,0);
 if(s.view==='relay')prepareRelay().catch(fail);
 if(s.view==='proof'&&!s.proofError&&!s.rehearsal)runProof('original').catch(fail);
}
s.render=render;
function guide(){
 modal(tr('Three checks before packing up','拆架前的三项核对'),`<div class="guideBody"><div class="buttonrow">${href(player('minute'),icon('play',14)+tr('Silent tour · 60 s','静音速览 · 60 秒'))}${watch()}</div>
 ${bundled?`<p class="micro">${tr('Only downloaded this HTML file?','如果只下载了这个网页，可看')} ${href(player('minute',true),tr('Online tour','在线速览'))} · ${href(player('watch',true),tr('Online walkthrough','在线讲解'))}</p>`:''}
 ${!desk.demo?`<p class="notice">${tr('The tour below describes the public example. Your CSV starts with no decisions. The trace and model tabs always show the public studies.','下列说明介绍公开示例。你的 CSV 初始无决定。实测与模型评测页始终指向公开资料。')}</p>`:''}
 <div class="buttonrow">${button('to:start',tr('Try two notes','试读两条'),'btn primary')}${button('to:queue',tr('Question test','追问评测'),'btn light')}${button('to:proof',tr('Check a handoff','交接演练'),'btn light')}${button('to:relay',tr('Read a reply','补测回单'),'btn light')}</div>
 <h3>01 · ${tr('Make the decision first','先取舍，后拟合')}</h3>
 <p>${tr('Review the original Chinese notes F3 and B3. The other 26 complete rows use simulated decisions based on Spark’s initial suggestions. Two incomplete rows are blocked. Use All trials to inspect them, or start blank.','先核对 F3、B3 的原文。其余 26 条完整记录按首轮建议预填演示决定，两条缺测记录锁定。可在全部记录里检查，或从空白表开始。')}</p>
 <p>${tr('Seal your choices to show the fit. Later changes form a new revision. Save the decision log to keep your work. Your browser retains nothing when you leave.','封存决定后才显示拟合值，后续修订写入新版本。关闭前请下载复核记录，本页不会自动保存。')}</p>
 <p>${tr('At each length average (elapsed time / full cycles)², then fit T² against metres with a free intercept. Each length gets one vote. The demonstration assumes a small angle, an effective length to the bob centre and no calibration claim.','同摆长先求各次（总时间 / 完整周期数）² 的平均值，再将其对以米计的摆长做带截距的直线拟合。每个摆长等权。演示假设小角度、摆长至球心，不用于仪器校准。')}</p>
 <h3>02 · ${tr('Follow real timestamps','回到实测时戳')}</h3>
 <div class="buttonrow">${button('to:bench',tr('Timing sheet','实测计时表')+icon('arrow',14),'link')}</div>
 <p>${tr('Try 20 and 10 periods on the same 37.3 cm series. Inspect both raw lines around a crossing. Compare the actual clock with an assumed 30 Hz and the original published figure.','在同一条 37.3 cm 曲线上分别查 20 和 10 周期，核对过零点两侧的原始行。可对比实际时戳、假定的 30 Hz 和论文图示。')}</p>
 <h3>03 · ${tr('Count complete cycles','核对完整周期')}</h3>
 <p>${tr('On U066, the recorder called “one” at the start. How many cycles had passed at “twenty”? Check the original note and try the counter.','在 U066 里，记录员起表时就报了“一”。报到“二十”时，完成了几个周期？核对原话，再用计数器试算。')}</p></div>
 <div class="modalActions">${button('to:count',tr('Counting test','计数试验'),'btn light')}${button('to:study',tr('Model tests','模型评测'),'btn light') }${button('to:notes',tr('Review notes','复核记录')+icon('arrow'),'btn primary')}</div>`);
}
function sources(){
 modal(tr('Sources & credits','来源与署名'),`
 <h3>${tr('Measurements','测量数据')}</h3><p>Marco Polo Moreno de Souza (2025). <i>Pendulum Tracker – SimuFísica application data.</i> ${href('https://doi.org/10.5281/zenodo.15569631','Zenodo 15569631')} · ${href('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}</p>
 <p>${tr('Original TXT/CSV exports are preserved. This project added parsing, deduplication, crossing times, plots, comparisons and synthetic requests. No original lab annotations were supplied.','保留原 TXT 和 CSV 导出。本项目增加解析、查重、过零时刻、绘图、对照和模拟请求。原资料未提供这些中文实验备注。')}</p>
 <p>${href('https://doi.org/10.1088/1361-6552/adf406','de Souza, Maia & de Andrade, Physics Education (2025)')}</p>
 <h3>${tr('Why conceal the fit?','为何隐藏拟合值？')}</h3>
 <p>${tr('Smith, Stein and Holmes documented how expectations can affect students’ experimental choices. This demonstration explores the issue and has not measured effects on students.','Smith、Stein 与 Holmes 记录了预期如何影响学生的实验决策。本演示探讨这个问题，没有测量对学生行为的影响。')}</p>
 <p>${href('https://doi.org/10.1103/PhysRevPhysEducRes.16.010113','Phys. Rev. Phys. Educ. Res. 16, 010113 (2020)')}</p>
 <h3>Spark × SparkACEHarness</h3>
 <p>${tr('Individual entry by AALWindfall. OpenAI Codex created the implementation, example notes, experiments, checks and walkthrough. Spark generated the recorded local judgments. Private-page inputs remain local.','AALWindfall 个人参赛。OpenAI Codex 编写程序、模拟备注、实验、检查与演示。星火在本机输出记录中的判断。自有输入留在本机。')}</p>
 <p>${href('https://github.com/XHToken/spark-ace-harness/tree/'+pack.desk.env.harness,'SparkACEHarness')} · ${href('https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF','Spark-X2.6-1.7B-GGUF')} · Apache 2.0</p>
 <details><summary>${tr('Model, device & settings','模型、设备和配置')}</summary>${code(pack.desk.env)}</details>
 <details><summary>Manrope · Source Serif 4 · fflate · qrcode-generator</summary><pre class="code">${esc($('#credits').content.textContent)}</pre></details>`);
}
async function handle(action){
 if(s.busy)return;
 const [a,id]=action.split(':');
 if(a==='close')return close();
 if(a==='guide')return guide();
 if(a==='sources')return sources();
 if(a==='language'){s.zh=!s.zh;return render()}
 if(a==='to'||a==='short-live'){
  close();
  s.view=a==='short-live'?'camera':id;
  if(a==='short-live')selectRequest('T01');
  return render(true);
 }
 if(a==='local-files'){close();s.view='notes';render(true);return filesDialog()}
 if(s.view==='relay')return relayAction(a,id);
 if(s.view==='bench')return windowAction(a,id);
 if(s.view==='start')return startAction(a,id);
 if(s.view==='proof')return proofAction(a,id);
 if(s.view==='ask'||s.view==='queue')return queryAction(a,id);
 if(s.view==='count')return countAction(a,id);
 if(s.view==='notes')return noteAction(a,id);
 if(s.view==='camera')return cameraAction(a,id);
 return studyAction(a,id);
}
function fail(e){console.error(e);alertText(tr('Stopped. ','已停止。')+e.message)}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]');
 if(!el||el.disabled)return;
 // A rapid second click after automatic advance must not decide a new row.
 if(el.dataset.act.startsWith('decide:')&&(e.detail>1||performance.now()-(s.lastAdvance??-1e5)<350))return;
 const before=s.focus;
 handle(el.dataset.act).then(()=>{
   if(el.dataset.act.startsWith('decide:')&&before!==s.focus)s.lastAdvance=performance.now();
 }).catch(fail);
});
document.addEventListener('keydown',e=>{
 if(e.target.matches('svg [data-act]')&&['Enter',' '].includes(e.key)){
  e.preventDefault();handle(e.target.dataset.act).catch(fail);
 }
});
document.addEventListener('change',e=>{
 const {id,value}=e.target;
 try{
  if(s.busy||!id)return;
  if(id==='goal'){s.draft.target=Number(value);render();$('#goal')?.focus({preventScroll:true})}
  else if(id==='reason'){s.draft=assign(s.draft,s.focus,'hold',value);render();$('#reason')?.focus({preventScroll:true})}
  else if(s.view==='queue'||s.view==='ask')queryChange(id,value);
  else if(s.view==='camera')traceChange(id,value);
  else if(s.view==='count')countChange(id,value);
  else if(s.view==='study')studyChange(id,value);
 }catch(err){fail(err)}
});
document.addEventListener('input',e=>{if(s.view==='count'&&e.target.type==='number')countChange(e.target.id,e.target.value);
 if(e.target.id==='endLabel')studyChange('endLabel',e.target.value)});
$('#drawer').addEventListener('click',e=>{if(e.target===$('#drawer')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}});
render();
