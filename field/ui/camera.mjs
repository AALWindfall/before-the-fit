import {camera as cam,state as s,tr,esc,number,button,icon,iconbutton,modal,close,alertText,download,saveJSON,chip,eyebrow,option,renderHeader,code,fact,href,repo,$,count} from './base.mjs';
import {SHORT,LONG1,LONG2,ANCHOR,DAMPED,DOI,credit,parseExport,observe,equalSeries,traceReceipt,verifyTrace} from '../trace.mjs';
import {waveform} from './plots.mjs';
const cache=new Map();
const text=()=>s.custom?s.custom.text:cam.raw[s.selectedFile];
const getSeries=file=>{
 if(!cache.has(file))cache.set(file,parseExport(cam.raw[file]));
 return cache.get(file);
};
const series=()=>s.custom?s.custom.data:getSeries(s.selectedFile);
const current=()=>({offset:s.offset,dir:s.dir,cycles:s.cycles,from:s.from,to:s.to});
const measurement=()=>observe(series(),current());
const origin=()=>!s.custom||Object.hasOwn(cam.raw,s.selectedFile)&&cam.raw[s.selectedFile]===text()?'archive':'private';
const nameOf=file=>file.replace('dados-quarto-esfera-','Q · ').replace('dados-sala-esfera-','S · ').replace('dados-sala-cadeado-','S2 · ').replace('cm.',' cm · ').replace('L=','').replace('_v',' / v');
const brief=()=>cam.rows.find(x=>x.id===s.request);
const caption=()=>s.custom?esc(s.custom.name):esc(nameOf(s.selectedFile));
const tells={
 T01:'Check the first twenty complete periods.',
 T02:'Check just the first ten round trips.',
 T03:'I meant the first twenty periods, not ten.',
 T04:'Use ten cycles. The twenty in the heading is from an old template.',
 T05:'Ten or twenty? Wait for the teacher to confirm.',
 T06:'Someone said twenty. Give me the time for the first ten complete cycles.',
 T07:'Take twenty whole periods in the first sixty seconds.',
 T08:'I first wanted ten. Now use the first twenty complete periods.',
 T09:'Wait. The number has not been decided.',
 T10:'Use the first ten periods and the actual timestamps.',
 T11:'Use the first ten periods after 300 seconds.',
 T12:'I only asked whether any signal remains. No cycle count was given.'
};
const warnText=k=>({short:tr('Too few crossings','过零次数不够'),confirm:tr('Ask the reviewer','等待确认'),available:tr('Interval found','已找到区间'),
 'no-crossing':tr('No crossing','没有过零'),uneven:tr('Uneven intervals','间隔异常'),gap:tr('Sampling gap','采样有缺口')})[k]||k;
export function selectRequest(id) {
 const row=cam.rows.find(x=>x.id===id);
 s.custom=null;s.request=id;s.selectedFile=row.file;s.offset=0;s.dir=1;s.cycles=row.received.amount??'all';
 s.event=0;s.from=row.from;s.to=row.to;s.traceMode=row.gate?'recorded':'confirm';
}
function selectFile(name) {
 Object.assign(s,{selectedFile:name,custom:null,request:null,traceMode:'manual',offset:0,dir:1,event:0,cycles:name===ANCHOR||name===DAMPED?'all':10,from:name===DAMPED?300:0,to:name===ANCHOR?60:null});
}
const presets=()=>[
 ['T01',tr('20 cycles','20 周期')],['T02',tr('10 cycles','10 周期')],
 ['clock',tr('Timebase','时间轴')],['damped',tr('Fading signal','衰减尾段')]
];
const seconds=n=>n==null?'—':number(n,5)+' s';
export function cameraPage(){
 const r=measurement(),b=brief(),asking=s.traceMode==='confirm',shown=r.eligible&&!asking;
 s.event=Math.max(0,Math.min(s.event,r.events.length-1));
 const e=r.events[s.event],counted=s.dir===1?tr('Rising crossings','向上过零'):tr('Falling crossings','向下过零');
 const active=s.request||(s.custom?'':s.selectedFile===ANCHOR?'clock':s.selectedFile===DAMPED?'damped':'');
 const title=tr('Count the gaps between crossings.','数过零之间的间隔。');
 const subtitle=tr('Real camera samples. The practice requests are fictional.','摄像数据来自真实实验，核对请求为演示编写。');
 const group=cam.groups.find(g=>g.includes(s.selectedFile));
 let verdict='';
 if(asking)verdict=tr('The count needs confirmation. Choose a count below to inspect it yourself.','模型或数量检查未通过。请在下方手动确认周期数。');
 else if(!r.events.length) verdict=tr('Samples are present, but no crossing supports a period here. The motion may still continue.','有采样点，但这段曲线没有过零证据，不能据此断言摆已停止。');
 else if(!r.valid&&s.cycles==='all')verdict=tr('Select an earlier start. One crossing alone cannot define a cycle.','只有一个过零点，无法确定周期。请将起点前移。');
 else if(!r.valid) verdict=tr('Need '+(Number(s.cycles)+1)+' crossings. Only '+(r.available+1)+' are available from this start.','需要 '+(Number(s.cycles)+1)+' 次同向过零，从当前起点只能找到 '+(r.available+1)+' 次。');
 else if(!r.eligible)verdict=tr('Check for missed crossings or a recording gap before trusting this window.','请先排查漏过零或录像缺口。');
 else verdict=tr('Crossings '+(s.offset+1)+'–'+(s.offset+r.n+1)+' span '+r.n+' whole cycles.','第 '+(s.offset+1)+' 至 '+(s.offset+r.n+1)+' 个同向过零点之间有 '+r.n+' 个完整周期。');
 return renderHeader(title,subtitle,`<div class="buttonrow">${button('to:bench',icon('sheet',16)+tr('Timing sheet','实测计时表'),'btn primary')}${button('compare',icon('layers')+tr('19 exports','19 份导出'),'btn light')}${button('import-trace',icon('up')+tr('Open trace','本机轨迹'),'btn light')}</div>`)+`
 <section class="darkPanel">
 <div class="scopeTop"><div><div class="microlabel">${s.custom?tr('LOCAL FILE','本机数据'):'SIMUFÍSICA  /  ZENODO 15569631'}</div><h2>${caption()}</h2></div>
  <div class="seg dark">${presets().map(([k,v])=>button('preset:'+k,v,'segItem'+(active===k?' active':''))).join('')}</div>
 </div>
 <div class="requestline">${b?`<div class="briefLine"><span class="mono">${b.id}</span><span lang="zh">${esc(b.note)}</span>${!s.zh?`<span class="english">${tells[b.id]}</span>`:''}</div>`:`<span>${s.from>=300?tr('Tail from 300 s','300 秒后的尾段'):s.to===60?tr('First 60 seconds','前 60 秒'):tr('Full recording','完整轨迹')}</span>`}
 ${button('routes',b?icon('spark',15)+tr('Spark reply','星火原话')+icon('next',14):tr('All 12 requests','全部 12 条请求')+icon('next',14),'link inverse')}</div>
 <div class="graphInset">${waveform(r)}</div>
 <div class="panHint">${tr('Swipe to see the rest of the trace.','左右滑动查看整条曲线。')}</div>
 <div class="scopeFacts">
 ${fact(tr('Samples','样本'),count(r.subset.length))}${fact(counted,r.events.length)}${fact(tr('Complete cycles','完整周期上限'),r.available)}
 ${fact(tr('Duration','区间时长'),shown?seconds(r.elapsed):'—')}${fact(tr('Period','周期'),shown?seconds(r.period):'—')}
 </div></section>
 <div class="signalResult ${shown?'good':'warn'}"><div>${icon(shown?'check':'info',19)}<b>${shown?tr('Interval found','区间已核实'):asking?tr('Needs a decision','等待确认'):tr('Withheld','暂不计算')}</b><span>${verdict}</span></div>
   <div class="buttonrow">${!s.custom&&s.selectedFile===SHORT&&s.request==='T01'?button('preset:T02',tr('Try ten cycles','改查 10 个周期')+icon('arrow',16),'btn primary'):''}
   ${button('receipt-trace',icon('down',15)+tr('Evidence','导出证据'),'btn light',asking?'disabled':'')}</div></div>
 <section class="panel traceDetail">
 <div class="scopeControls">
 <label>${tr('Recording','选择轨迹')}<select id="traceFile">${s.custom?option('local',tr('Local · ','本机 · ')+s.custom.name,true):''}${Object.keys(cam.raw).map(n=>option(n,nameOf(n),!s.custom&&n===s.selectedFile)).join('')}</select></label>
 <label>${tr('Count','周期数')}<select id="traceCount">${asking?`<option value="" disabled selected>${tr('Choose…','请选择…')}</option>`:''}${[5,10,20,'all'].map(n=>option(n,n==='all'?tr('All','全部'):n,!asking&&n===s.cycles)).join('')}</select></label>
 <label>${tr('Direction','方向')}<select id="traceDirection">${option(1,tr('Rising','向上'),s.dir===1)}${option(-1,tr('Falling','向下'),s.dir===-1)}</select></label>
 <label>${tr('Start at','起点')}<input type="number" id="traceOffset" min="1" max="${Math.max(1,r.events.length)}" value="${s.offset+1}" ${!r.events.length?'disabled':''}/></label>
 ${!s.custom&&!asking&&(s.selectedFile===DAMPED||s.selectedFile===ANCHOR)?button('window',s.from===300?tr('First 60 s','前 60 秒'):s.selectedFile===DAMPED?tr('Tail','尾段'):s.to?tr('Full','全段'):tr('First 60 s','前 60 秒'),'btn light'):''}
 </div>
 <div class="traceBottom">
 <div>
  <div class="cardHeader"><h3>${tr('Trace the source','逐行核对')}</h3><div class="buttonrow small">${iconbutton('previous-event','prev',tr('Previous crossing','上个过零点'),!s.event)}<span class="mono">${e?'#'+(s.event+1):'—'}</span>${iconbutton('next-event','next',tr('Next crossing','下个过零点'),s.event>=r.events.length-1)}</div></div>
  ${e?`<input class="scrub" aria-label="${tr('Selected crossing','所选过零点')}" type="range" id="crossing" min="1" max="${r.events.length}" value="${s.event+1}">
   <div class="buttonrow jumpEnds">${button('event:'+s.offset,tr('Start','起点')+' #'+(s.offset+1),'link')}${shown?button('event:'+(s.offset+r.n),tr('End','终点')+' #'+(s.offset+r.n+1),'link'):''}</div>
   <table class="sourceTable"><thead><tr><th>${tr('File line','原始行号')}</th><th>t (s)</th><th>θ (°)</th></tr></thead>
    <tbody><tr><td>${e.left}</td><td>${number(e.t0,4)}</td><td>${number(e.a0,4)}</td></tr><tr><td>${e.right}</td><td>${number(e.t1,4)}</td><td>${number(e.a1,4)}</td></tr></tbody></table>
   <p>${tr('Linear interpolation','线性插值')} <b>${number(e.time,6)} s</b> · ${button('formula',tr('How?','怎么算？'),'link')}</p>`:
   `<p>${tr('Neither endpoint can be identified. Keep the interval empty.','无法定位区间端点，时长保持空白。')}</p>`}
  <div class="buttonrow">${button('raw-file',icon('down',15)+tr('Source','原始文件'),'link') }${button('verify-trace',icon('up',15)+tr('Check a receipt','核对证据文件'),'link')}</div>
 </div>
 <div class="clockCompare">
  <h3>${tr('Would 30 Hz give the same result?','假定每秒 30 次采样，会一样吗？')}</h3>
  <p>${tr('Keep the two crossing brackets. Swap the clock for the sample index divided by 30.','保持过零位置不变，将真实时戳换成样本序号除以 30。')}</p>
  <div class="facts">${fact(tr('Recorded time','原时戳'),shown?seconds(r.period):'—') }${fact(tr('Assumed 30 Hz','假定 30 Hz'),shown?seconds(r.assumed):'—') }${fact(tr('Difference','差异'),shown?number((r.assumed-r.period)*1000,2)+' ms':'—')}</div>
  <p class="micro">${s.custom?(origin()==='archive'?tr('This local text exactly matches the named archive file.','本机文本与同名归档逐字相同。'):tr('Results use only this local file.','仅使用本机载入文件。')):group?.length>1?tr('Two equivalent exports share this series. They count once.','这个序列有两份完全相同的数值导出，只能算一条。'):tr('Numerical precision exceeds camera resolution. Check the sampling and physical assumptions.','计算保留位数多于仪器精度，请另核采样和实验条件。')}</p>
  ${button('figure',tr('Compare nine published points','对照论文图中的九个点')+icon('arrow',15),'link')}
 </div>
 </div></section>
 <div class="belowRow credit"><span>${href(DOI,esc(credit))} · ${tr('Plots and intervals recalculated here.','曲线与区间由本页重算。')}</span>${button('limits',tr('Methods & limits','方法与局限'),'link')}</div>`;
}

export function cameraModal(a) {
 if(a==='routes'){
  const b=brief();
  modal(tr('What did Spark request?','星火建议核对什么？'),`<p>${tr('The host supplies a file and a window. Spark sees one synthetic Chinese request and returns a count with an exact excerpt. Multiple counts need human confirmation. A valid intent cannot create a missing endpoint.','文件和时间窗由宿主指定。模型只看到一条模拟中文请求，给出数量和原文摘录。数量冲突时需人工确认，意图正确也不能凭空生成过零点。')}</p>
   ${b?`<p><b>${b.id}</b> ${esc(b.note)}</p>${code(b.response.raw)}<div class="facts">${fact(tr('Expected','预设要求'),b.answer)}${fact('Spark',b.intent)}${fact(tr('Route','实际转交'),b.routed)}</div>`:''}
   <p class="notice">${tr('Spark matched 10 of 12 intents. The guard routed 4. Only 2 had enough evidence for an interval. Five clear requests went back to a person.','12 条中模型正确识别 10 条，检查后自动转交 4 条，仅 2 条足以计算区间。5 条原本明确的请求被交回人工。')}</p>
   <div class="tableClip"><table><thead><tr><th>ID</th><th>${tr('Request','请求')}</th><th>${tr('Key','参考')}</th><th>Spark</th><th>${tr('Outcome','结果')}</th></tr></thead><tbody>
   ${cam.rows.map(t=>`<tr class="${b?.id===t.id?'focusrow':''}"><td>${button('request:'+t.id,t.id,'link')}</td><td lang="zh">${esc(t.note)}${!s.zh?`<small>${tells[t.id]}</small>`:''}</td><td>${t.answer}</td><td>${t.intent}</td><td>${warnText(t.received.status)}</td></tr>`).join('')}</tbody></table></div>`,true);
 }else if(a==='compare'){
  modal(tr('One recording, two formats','同一条轨迹，两种导出格式'),`<p>${tr('19 exported files contain 16 distinct series at 14 nominal lengths. We compare every time, angle and angular velocity after parsing decimal commas. Different series alone cannot prove independent trials.','19 份文件，16 条不同的数值序列，14 个名义摆长。统一小数分隔符后逐项比较时间、角度和角速度。两条数值不同的轨迹也未必是独立实验。')}</p>
  <div class="pairCode">${code(cam.raw[SHORT].split(/\r?\n/)[2])}${code(cam.raw[SHORT.replace('.txt','.csv')].split(/\r?\n/)[2])}</div>
  <p>${tr('Every one of the 715 triples above agrees across both 37.3 cm files in the same room. Compare the two different 63.3 cm files.','同组 37.3 cm 两份导出中的 715 组三元数据全部相同。63.3 cm 的两份文件则不同。')}</p>
  <div class="tableClip"><table><thead><tr><th>${tr('Pick a trace','选择轨迹')}</th><th>${tr('Samples','样本')}</th><th>${tr('Formats','格式')}</th><th>${tr('20 cycles','20 周期')}</th></tr></thead><tbody>
  ${cam.groups.map(g=>{const n=g.find(t=>t.endsWith('.txt'))||g[0],v=getSeries(n),r=observe(v,{cycles:20});return `<tr><td>${button('file:'+n,esc(nameOf(n)),'link')}</td><td>${count(v.length)}</td><td>${g.length>1?chip('TXT = CSV','green'):'TXT'}</td><td>${r.eligible?seconds(r.elapsed):'—'}</td></tr>`}).join('')}</tbody></table></div>
  <p class="micro">Q = quarto / esfera · S = sala / esfera · S2 = sala / cadeado</p>`,true);
 }else if(a==='formula'){
  modal(tr('From the bracket to the period','从相邻样本到周期'),`<p>${tr('A rising crossing has θ₀ < 0 and θ₁ ≥ 0. For a falling crossing reverse both signs. Use consecutive samples and interpolate on their measured times.','向上过零要求前一点角度小于零、后一点不小于零。向下时角度取反。使用相邻样本和原始时间戳。')}</p>
  ${code('t* = t₀ − θ₀ × (t₁ − t₀) / (θ₁ − θ₀)\nT = (t*[i+n] − t*[i]) / n')}<p>${tr('Counting 20 intervals needs 21 crossings in the same direction. The starting event is index zero. Source lines include both headers.','20 个完整周期需要 21 个同向过零点，起点计为零。行号包含两行表头。')}</p>${button('to:study',tr('Try the count on U066','用 U066 试算周期')+icon('arrow'),'btn primary')}`);
 }else if(a==='figure'){
  modal(tr('Reading the published figure','对照已发表的图'),`<p>${tr('We read nine points from the author’s vector figure. For the first ten cycles, mean absolute distance to Figure 4a changes from 16.70 to 3.32 ms when we use recorded times instead of assuming 30 Hz. Two lengths move farther away.','从作者归档的矢量图读取九个点。取前十个周期，使用原时间戳后，与图 4a 约读值的平均绝对差从 16.70 毫秒降至 3.32 毫秒。其中两项反而更远。')}</p>
  <div class="tableClip"><table><thead><tr><th>mm</th><th>30 Hz (s)</th><th>${tr('Clock','时戳')} (s)</th><th>Fig. 4a (s)</th><th>${tr('Closer','更近')}</th></tr></thead><tbody>
  ${Object.entries(cam.fig.periods).map(([f,q])=>{const ab=cam.fig.summary.figure_4a_s.fixed_30hz_closer_mm.includes(q.nominal_mm);return `<tr class="${ab?'focusrow':''}"><td>${button('file:'+f,q.nominal_mm,'link')}</td><td>${number(q.first_10_assume_30hz_s,5)}</td><td>${number(q.first_10_mean_period_s,5)}</td><td>${number(q.figure_4a_s,5)}</td><td>${ab?'30 Hz':tr('Clock','时戳')}</td></tr>`}).join('')}</tbody></table></div>
  <p>${tr('The plot and the exports are from the same study. Distance measures agreement between methods, not physical accuracy. Three traces at 37.3 and 63.3 cm have no matching marker.','图与导出文件来自同一研究，差值只代表不同计算方法间的一致程度。37.3 和 63.3 cm 的三条序列没有对应图点。')}</p>
  ${href(repo+'/blob/main/field/camera/FIGURE4.md',tr('Calibration and sources','图表标定及出处'))}`,true);
 }else if(a==='limits'){
  modal(tr('Measurement limits','测量局限'),`<p>${tr('The default 37.3 cm window has 19 rising crossings (18 periods) or 20 falling crossings (19 periods). Neither reaches the 21 needed for 20 full periods. Do not concatenate repeated exports. In the 31.2 cm tail after 300 s all 1,451 angles are negative. The signal exists but this method cannot give its period.','默认 37.3 cm 样例有 19 个向上过零点（18 周期），换成向下有 20 个（19 周期），都不够计 20 个整周期需要的 21 个同向过零点。不能拼接相同的导出。31.2 cm 样例从 300 秒起的 1,451 个角度全部为负，有时序也无法按过零法给出周期。')}</p>
  <p>${tr('At 45.8 cm the first 60 s give 1.367660 s by rising crossings and 1.367672 s by falling crossings. The authors’ spectral result is 1.3630 s. The included independent spectral analysis uses a different window from these first 60 seconds.','45.8 cm 最初 60 秒，向上过零法给出 1.367660 秒，向下法 1.367672 秒。论文频谱结果为 1.3630 秒。附带频谱核查还单列了不同取样时间窗。')}</p>
  <p>${tr('Intervals more than 25% from the local median or timestamp gaps larger than a quarter of it warrant inspection. These engineering checks cannot rule out sampling error or bias. We do not mix the camera readings into the small-angle notebook fit.','若区间偏离本段中位数超过 25%，或采样间隔大于该中位数的四分之一，就暂缓。此检查无法排除采样误差或偏差。摄像数据与小角度教学拟合分开。')}</p>${href(repo+'/blob/main/field/camera/SOURCES.md','Data, methods & credit')}`);
 }else return false;
 return true;
}


export function traceChange(id,value){
 if(id==='traceFile'&&value==='local'&&s.custom)return true;
 if(id==='traceFile')selectFile(value);
 else if(id==='crossing')s.event=Number(value)-1;
 else if(id==='traceOffset'){
   const n=Number(value),end=measurement().events.length;
   if(!Number.isSafeInteger(n)||n<1||n>end){
     alertText(tr('Choose a whole crossing number from 1 to ','起点须为整数，范围 1 至 ')+end);
     $('#traceOffset').value=String(s.offset+1);
     return true;
   }
   s.offset=s.event=n-1;
 }
 else if(id==='traceDirection'){s.dir=Number(value);s.offset=s.event=0}
 else if(id==='traceCount')s.cycles=value==='all'?'all':Number(value);
 else return false;
 if(id==='traceCount'||(['traceDirection','traceOffset'].includes(id)&&s.traceMode!=='confirm')){s.traceMode='manual';s.request=null}
 s.render();
 document.getElementById(id)?.focus({preventScroll:true});
 return true;
}
function filePicker(verify){
 const input=document.createElement('input');input.type='file';input.accept=verify?'.json':'.csv,.txt';
 input.addEventListener('change',async()=>{
  const file=input.files[0];if(!file)return;
  try{
   if(file.size>3e6)throw Error(tr('File too large. Maximum 3 MB.','文件超过 3 MB。'));
   const t=new TextDecoder('utf8',{fatal:true}).decode(await file.arrayBuffer());
   if(verify){
     const receipt=await verifyTrace(JSON.parse(t),s.selectedFile,text(),origin());
     const withheld=receipt.review.length>0;
     const status=withheld?tr('Evidence matches · measurement withheld','证据一致 · 测量结果暂缓采用'):tr('Evidence matches','对应证据一致');
     const reasons=receipt.review.map(warnText).join(' / ');
     modal(status,`<p class="notice${withheld?' warn':''}">${withheld?esc(reasons)+' · '+tr('The file is consistent. Do not use this window for a period measurement. Any values in the receipt are diagnostic only.','文件内容一致，但此区间不宜用于测量周期。证据文件中的数值仅供排查。'):tr('Recomputed every bracket and the timing window against the active file.','当前文件已逐行核对全部过零区间与时戳。')}</p>${code({file:receipt.name,window:receipt.options,review:receipt.review,intervals:withheld?null:receipt.cycles,period:withheld?null:receipt.period})}`);
   }else{
     const data=parseExport(t);
     Object.assign(s,{custom:{text:t,data,name:file.name},selectedFile:file.name,request:null,offset:0,cycles:10,from:0,to:null,dir:1,event:0,traceMode:'manual'});
     close();s.render(true);
     const matches=Object.keys(cam.raw).filter(f=>equalSeries(data,getSeries(f)));
     alertText(matches.length?tr('Exact public data match: ','与公开导出完全一致 ')+matches.join(' / '):tr('Opened locally. The page made no upload.','已在本机读取，页面未上传。'));
   }
  }catch(e){modal(tr('Cannot verify this file','无法核对该文件'),`<p class="notice warn">${esc(e.message)}</p>`)}
 });
 input.click();
}
export async function cameraAction(a,id) {
 if(cameraModal(a))return;
 if(a==='preset'){
   if(id==='clock')selectFile(ANCHOR);
   else if(id==='damped')selectFile(DAMPED);
   else selectRequest(id);
 }else if(a==='request'){selectRequest(id);s.view='camera'}
 else if(a==='file')selectFile(id);
 else if(a==='event')s.event=Number(id);
 else if(a==='previous-event')s.event--;
 else if(a==='next-event')s.event++;
 else if(a==='raw-file')return download(s.selectedFile,text(),'text/plain;charset=utf-8');
 else if(a==='receipt-trace'){
   if(s.traceMode==='confirm')return;
   const receipt=await traceReceipt(s.selectedFile,text(),current(),origin());
   return saveJSON('Crossings.json',receipt);
 }else if(a==='verify-trace')return filePicker(true);
 else if(a==='import-trace'){
   return modal(tr('Open your own export','打开自己的导出文件'),`<p>${tr('Use the original SimuFísica Pendulum Tracker TXT or semicolon CSV. Leave the two header lines intact. This page reads at most 3 MB and 50,000 measurements, locally. The trace is separate from the notebook fit.','支持 SimuFísica Pendulum Tracker 的 TXT 或分号 CSV 原始导出。保留两行表头。只在本机解析，限制为 3 MB、5 万条。该轨迹不会混入课堂拟合。')}</p>${code(cam.raw[SHORT].split(/\r?\n/).slice(0,4).join('\n'))}<div class="buttonrow">${button('picker',icon('up')+tr('Select file','选择文件'),'btn primary') }${button('sample-raw',tr('Get a sample','下载样例'),'btn light')}</div>`);
 }else if(a==='sample-raw')return download(SHORT,cam.raw[SHORT],'text/plain;charset=utf-8');
 else if(a==='picker')return filePicker(false);
 else if(a==='window'){
  if(s.traceMode==='confirm')return;
  if(s.selectedFile===DAMPED){s.from=s.from?0:300;s.to=s.from?null:60}
  else{s.to=s.to?null:60}
  s.event=s.offset=0;
  if(s.traceMode!=='confirm'){s.request=null;s.traceMode='manual'}
 }else return;
 close();s.render(a==='request'||a==='file');
}

