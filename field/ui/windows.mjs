import {state as s,camera,desk,tr,esc,number,button,icon,eyebrow,chip,download,saveJSON,renderHeader,href,repo,modal,$,say,close} from './base.mjs';
import {sampleWindows} from '../camera/intervals.mjs';
import {archiveCycles} from '../camera/identity.mjs';
import {manualDesk} from '../bench.mjs';
import {assertThat} from '../review.mjs';
import {credit,DOI} from '../trace.mjs';
import {offer,workspaceAction} from './workspace.mjs';

const bundles=new Map();
function bundle(n){
 if(!bundles.has(n))bundles.set(n,sampleWindows(camera.raw,n));
 return bundles.get(n);
}
const tag=(a,b)=>a?`<span class="mono">${a.left}–${a.right} ${b?'→ '+b.left+'–'+b.right:''}</span>`:'—';
const creditLine=()=>`<div class="windowCredit">${href(DOI,'M. P. Moreno de Souza (2025) · Zenodo 15569631')} · ${href('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')}<p>${tr('Derived here from 13 quarto/esfera files. We collapsed one exact duplicate and interpolated rising crossings. Different traces need not be independent trials.','从 13 份 quarto/esfera 文件去除一组完全重复的导出，插值计算向上过零。曲线不同也不代表实验一定独立。')}</p></div>`;
export const timingWarning=()=>tr('Illustration only. Recorded peaks exceed 5°. Lengths come from filenames, without verification of the effective length.','仅供演示。计时段的角度峰值超过 5°。摆长取自文件名，实际有效摆长未经核实。');
export function archiveNote(r){
 const n=archiveCycles(desk);
 const x=bundle(n).rows.find(t=>t.id===r.id);
 if(!x)return '';
 return `<div class="archiveNote"><b>${x.seconds?
   tr('Time from rising crossing 1 to '+(n+1)+'.','计时从第 1 次向上过零到第 '+(n+1)+' 次。'):
   tr('Only 19 rises for a request of 20 cycles.','要求 20 周期，只观察到 19 次向上过零。')}</b>
   <p>${x.peak?tr('Peak','峰值')+' '+number(x.peak,2)+'° · ':''}${tag(x.head,x.foot)}</p>
   <div class="buttonrow">${button('archive-cell:'+r.id,tr('Original samples','原始采样行')+icon('next',14),'link')}${button('to:bench',tr('Timing table','计时表'),'link')}</div></div>`;
}
function bracket(x,p,k){
 const raw=camera.raw[x.file].split(/\r?\n/);
 return `<div class="bracket"><div class="cardHeader"><b>#${k} · ${number(p.time,9)} s</b>${tag(p)}</div>
 <pre>${esc(raw[p.left-1])}\n${esc(raw[p.right-1])}</pre></div>`;
}
function stepDetail(r,n){
 return `<div class="cardHeader">${eyebrow(r.id+' · '+r.mm+' mm')}${chip(r.seconds?tr('Interval','计时区间'):tr('Too short','长度不足'),r.seconds?'green':'orange')}</div>
  <div class="timingTotal">${r.seconds?number(+r.seconds,6):'—'} <small>s</small></div>
  <p class="windowStats">${r.samples} ${tr('samples','采样点')} · ${r.crossings} ${tr('rises','次上穿')} · ${r.available} ${tr('periods available','可数完整周期')}</p>
  <p class="lineLegend">${tr('Source lines · seconds / angle ° / angular velocity °/s','原始行 · 秒 / 角度 ° / 角速度 °/s')}</p>
  ${bracket(r,r.head,1)}
  ${r.foot?bracket(r,r.foot,n+1):`<div class="notice warn">${icon('info',17)} ${tr('Twenty cycles require 21 rises. The second export is a copy of the same sequence. It cannot extend the recording.','20 周期需要 21 个上穿点。另一份导出与这条曲线完全重复，不能接在后面补足次数。')}</div>`}
  ${r.peak?`<p class="windowStats">${tr('Peak |angle|','最大绝对摆角')} · ${number(r.peak,4)}°</p>`:''}
  <div class="buttonrow windowLinks">${button('window-file:'+r.id,icon('down',15)+tr('Raw TXT','原始 TXT'),'link')}${button('window-evidence:'+r.id,tr('Timing details','计算细节')+icon('next',14),'link')}</div>`;
}
export function windowPage(){
 const n=s.windowCycles,d=bundle(n),x=d.rows.find(r=>r.id===s.windowId);
 const valid=d.rows.filter(r=>r.seconds).length;
 return renderHeader(tr('From frames to a <span class="inkMark">timing sheet.</span>','从摄像轨迹到<span class="inkMark">计时表</span>'),
  tr('Start at the first rising crossing. Review every interval before making a fit.','从第一次向上过零开始。逐条核实计时区间，取舍后才显示拟合。'),
  `<div class="buttonrow">${button('to:camera',icon('scope',16)+tr('Traces','实测曲线'),'btn light')}${button('window-csv',icon('down',16)+'CSV','btn light')}${button('window-offer',tr('Review in notebook','送入记录本')+icon('arrow',16),'btn primary')}</div>`)+`
 <div class="spread windowGrid">
 <section class="paper">
   <div class="cardHeader"><div class="seg">${[10,20].map(c=>button('window-count:'+c,c+tr(' cycles',' 周期'),'segItem'+(n===c?' active':''),'aria-pressed="'+(n===c)+'"')).join('')}</div>
    <strong>${valid} / 12 ${tr('timed','可计时')}</strong></div>
   <div class="tableClip"><table class="windowTable"><thead><tr><th>ID</th><th>mm</th><th>${tr('Rises','上穿')}</th><th>${tr('Time (s)','时间 (s)')}</th><th>${tr('Peak','峰值')} °</th></tr></thead>
    <tbody>${d.rows.map(r=>`<tr class="${x===r?'focusrow':''}"><td>${button('window-row:'+r.id,r.id+icon('next',12),'link mono','aria-pressed="'+(r===x)+'"')}</td><td>${r.mm}</td><td>${r.crossings}</td><td>${r.seconds?number(+r.seconds,6):'—'}</td><td>${number(r.peak,2)}</td></tr>`).join('')}</tbody></table></div>
    <p class="micro">${tr('The last two 633 mm recordings differ. Both remain in the same length group.','两条 633 mm 轨迹的读数不同。保留两条，归到同一摆长。')}</p>
 </section>
 <section class="instrument windowFocus">
  ${stepDetail(x,n)}
  <div class="angleFlag">${icon('info',16)}<p>${timingWarning()}</p></div>
  <div class="buttonrow">${button('window-offer',tr('Make a blank review','生成空白复核单')+icon('arrow',16),'btn primary')}${button('window-record',tr('Evidence JSON','依据 JSON'),'link')}</div>
 </section>
 </div>${creditLine()}
 <div class="belowRow"><span>${tr('Manual decisions only. The ten- and twenty-period windows overlap. Do not pool them.','这批数据需要手动取舍。10 周期和 20 周期区间有重叠，切勿合并计算。')}</span>${href(repo+'/blob/main/field/camera/BRIDGE.md',tr('Reproduce','复算'))}</div>`;
}
export async function windowAction(a,id){
 const n=s.view==='notes'?archiveCycles(desk):s.windowCycles;
 if(a==='use-source')return workspaceAction(a,id);
 if(a==='window-count'){
  s.windowCycles=Number(id);s.render();say($('.windowGrid strong').textContent);return;
 }
 const data=bundle(n),x=data.rows.find(r=>r.id===(id||s.windowId));
 if(a==='window-row'){s.windowId=id;s.render();if(matchMedia('(max-width:910px)').matches)$('.windowFocus')?.scrollIntoView({block:'start'});return}
 if(a==='window-file')return download(x.file,camera.raw[x.file],'text/plain;charset=utf-8');
 if(a==='archive-cell')return modal(tr('Timing evidence','计时依据'),`<div class="windowFocus">${stepDetail(x,n)}<p class="micro">${timingWarning()}</p>${creditLine()}</div>`);
 if(a==='window-evidence'){
   return modal(x.id+' · '+tr('Rising crossings','向上过零'),`<p class="mono">${esc(x.file)}</p>
   <p>${tr('Linear interpolation where a₀ < 0 ≤ a₁. Subtract unrounded crossing times. Displayed digits support replay, not claims of precision.','在 a₀ < 0 ≤ a₁ 的两点间线性插值。两个时刻先相减，再舍入。显示位数只供复算。')}</p>
   <p class="mono">t* = t₀ − a₀ (t₁ − t₀) / (a₁ − a₀)</p>
   <p>${tr('Start and stop include the source line numbers. Peak is the maximum observed absolute angle between the outer rows, endpoints included.','起止点附原始行号。峰值为首末两对采样行所包围区间内角度绝对值的最大观测值，包含端点。')}</p>
   <pre class="code">${esc(JSON.stringify(x,null,2))}</pre>
   <div class="modalActions">${button('window-file:'+x.id,icon('down')+'TXT','btn light')}${button('close',tr('Back','返回'),'btn primary')}</div>`);
 }
 if(a==='window-record'){
  const {csv,...receipt}=data;
  const verified=await manualDesk(new TextEncoder().encode(csv));
  assertThat(archiveCycles(verified)===n);
  return saveJSON('camera-'+n+'.json',{...receipt,csvSha256:verified.csv});
 }
 if(a==='window-offer'||a==='window-csv'){
  const bytes=new TextEncoder().encode(data.csv),verified=await manualDesk(bytes);
  assertThat(archiveCycles(verified)===n,'Derived CSV no longer matches the published timing sheet.');
  if(a==='window-csv')return download('camera-'+n+'.csv',bytes,'text/csv;charset=utf-8');
  return offer(verified);
 }
}
