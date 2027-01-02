import {desk,state as s,pack,tr,esc,button,icon,modal,close,alertText,download,code,selectDesk} from './base.mjs';
import {archiveCycles} from '../camera/identity.mjs';
import {manualDesk,header,template,repeatRows,repeatCsv} from '../bench.mjs';
import {exchangeButtons} from './transfer.mjs';
import {returnAction,returnFiles,resumeReply} from './return.mjs';

export function returnButton(snapshot){
  if(!snapshot?.result.gap || desk.rows.length + snapshot.result.gap > 500)return '';
  return '<div class="repeatTools">'+button('return-start',icon('plus',15)+tr('Enter repeats','补测回填'),'link returnButton')+exchangeButtons(true)+resumeReply(snapshot)+'</div>';
}

export function imports(){
  return `<h3>${tr('Review a CSV offline','离线复核 CSV')}</h3>
    <p>${tr('Choose a UTF-8 notebook. No upload, model or prefilled decisions. For new Spark replies, use the local runner below.','直接选择 UTF-8 记录本。不上传、不调用模型、不预填决定。需要星火推理时，请用下面的本机程序。')}</p>
    ${code(header)}
    <p class="micro">${tr('One line per trial. Use a letter first in each unique ID. Enter length in mm, whole cycles, and elapsed seconds. Quote fields containing commas. Up to 500 rows.','每行一次测量，编号以英文字母开头且不可重复。依次填写毫米、完整周期数、总秒数、备注。含英文逗号的字段加双引号。最多 500 行。')}</p>
    <div class="buttonrow">${button('open-csv',icon('up')+tr('Open CSV','打开 CSV'),'btn primary')}${button('template',icon('down')+tr('Blank CSV','空白模板'),'btn light')}${desk!==pack.desk?button('original',tr('Restore embedded case','恢复内置记录'),'btn light'):''}</div>
    ${returnFiles()}`;
}
let staged;
export function offer(data){
  staged=data;
  const blocked=data.rows.filter(r=>r.block).length;
  const preview=data.rows.slice(0,3).map(r=>`<tr><td>${esc(r.id)}</td><td>${esc(r.length||'—')}</td><td>${esc(r.cycles||'—')}</td><td>${esc(r.seconds||'—')}</td><td>${esc(r.note.slice(0,72))}</td></tr>`).join('');
  modal(tr('Check this source first','请先核对输入'),`<p>${data.rows.length} ${tr('trials','条记录')} · ${blocked} ${tr('blocked','条缺数或无效')} · <span class="mono">${data.csv.slice(0,12)}</span></p>
   <div class="tableClip"><table><thead><tr><th>ID</th><th>mm</th><th>${tr('Cycles','周期数')}</th><th>s</th><th>${tr('Note','备注')}</th></tr></thead><tbody>${preview}</tbody></table></div>
   ${archiveCycles(data)?`<p class="notice warn">${tr('Public camera timing only. All measured peaks exceed 5°. Nominal lengths are unverified. Target starts at one per length.','公开摄像计时样例。各计时段峰值都超过 5°，摆长为未经核实的名义值。初始目标设为每个摆长一条。')}</p>`:''}
   <p class="notice warn">${tr('Check the units first. A 35 cm pendulum needs 350 mm here. Opening a source clears the current review in this tab. Save the log first if you need it. Only the first three rows are shown above.','请先看单位。35 厘米的摆长要填 350 毫米。切换数据将清空本页复核进度，如需保留请先保存记录。上方只预览前三条。')}</p>
   <div class="modalActions">${button('close',tr('Cancel','取消'),'btn light')}${button('use-source',tr('Open this notebook','打开这份记录'),'btn primary')}</div>`,true);
}
function csvProblem(reason){
 const repeat=reason.match(/^Invalid or duplicate row at line (\d+)$/);
 if(repeat)return tr(reason,'第 '+repeat[1]+' 行格式有误或编号重复。');
 if(reason.startsWith('Expected id,'))return tr(reason,'请保留原表头，另填 1 至 500 行记录。');
 if(/UTF-?8|decode|encoding/i.test(reason))return tr(reason,'请另存为 UTF-8 格式再打开。');
 if(/CSV field|quote|comma/i.test(reason))return tr(reason,'字段的引号或英文逗号格式有误。');
 if(/size|1.5 MB/i.test(reason))return tr(reason,'文件过大或包含不支持的控制字符。');
 return reason;
}
function openCsv(){
  const input=document.createElement('input');input.type='file';input.accept='.csv,text/csv';
  input.onchange=async()=>{
    const file=input.files[0]; if(!file)return;
    try{
      if(file.size>1500000)throw Error('File exceeds 1.5 MB');
      const data=await manualDesk(new Uint8Array(await file.arrayBuffer()));
      offer(data);
    }catch(e){
      modal(tr('Check your CSV','请检查 CSV'),`<p class="notice warn">${esc(csvProblem(e.message))}</p><p>${tr('The active notebook was preserved. Keep the original header, five fields per line and unique IDs.','当前记录未改变。请保留原始列名，每行五项，编号不重复。')}</p>${button('files',tr('Back to files','返回文件'),'btn light')}`);
    }
  };
  input.click();
}
const textCsv=(name,content)=>download(name,'\uFEFF'+content,'text/csv;charset=utf-8');
const chunks=rows=>Array.from({length:Math.ceil(rows.length/500)},(_,i)=>rows.slice(i*500,(i+1)*500));
function printable(snapshot,rows){
 const {result:r,draft,revision,seal}=snapshot;
 return `<div class="slipTop"><div><h2>Before the Fit</h2><p>${tr('Repeat sheet','补测单')} · V${revision} · ${desk.demo?tr('Practice only','教学示例'):tr('Local record','本机记录')}</p></div>
 <div><div>${tr('Goal per length','各组目标')}  ${draft.target}</div><span class="mono">${seal.slice(0,16)}</span></div></div>
 <p>${tr('Match the original conditions. Measure from the pivot to the centre of the bob. Start at zero, count full cycles in one direction and note any interruption.','保持实验条件一致。摆长量至球心。起点记零，只数同方向的完整周期，注明任何干扰。')}</p>
 <p>${tr('Group ___________________  Date ___________________','组别 ___________________  日期 ___________________')} </p>
 ${r.open?`<p>${tr('Open decisions','待定记录')}  ${r.open} · ${tr('Review them before repeating.','请先核对再补测。')}</p>`:''}
 <table class="paperList"><thead><tr><th>ID</th><th>mm</th><th>${tr('Cycles','完整周期数')}</th><th>${tr('Time (s)','总时间 (s)')}</th><th>${tr('Notes and checks','备注与核对')}</th></tr></thead><tbody>
 ${rows.map(b=>`<tr><td>${b.id}</td><td>${b.mm}</td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>`;
}
export function repeatSheet(snapshot,table){
 const out=snapshot.result,rows=repeatRows(desk,out);
 const sizes=out.lengths.filter(b=>b.gap).map(b=>b.mm+' mm × '+b.gap);
 const plan=rows.length?sizes.join('   ·   '):tr('Every known length meets the selected target.','已知摆长全部达到目标。');
 modal(tr('Repeat sheet','补测单')+' · V'+snapshot.revision,`<div class="notice">${icon('list')}<b>${esc(plan)}</b></div>
 ${returnButton(snapshot)}
 ${out.open?`<p class="notice warn">${tr('Review the remaining open rows first. The gap may fall from '+out.gap+' to '+out.low+'.','请先核对未决定项。补测数可能从 '+out.gap+' 降到 '+out.low+'。')}</p>`:''}
 <p>${tr('Each row in the blank sheet is a new run. Match the setup, start at zero, count crossings in one direction and record the total time.','空表中每行是一次新测量。保持条件一致，起点记零，同向计数并记录总时间。')}</p>
 ${table}
 ${rows.length?`<p class="micro">${desk.rows.length+rows.length>500?tr('This would exceed 500 rows. Split independent sessions by complete length groups. Never combine estimates from separate pages as a single fit.','合并会超过 500 条。请按完整的摆长分组拆成独立来源，不要把分页面的拟合结果当成一次拟合。'):tr('Enter repeats here to keep the original decisions. You can also print a blank sheet or append completed CSV rows to your own file for a fresh review.','选择“补测回填”可保留原决定。也可打印空表，或把填好的补测行追加到自己的 CSV 后重新复核。')}</p>
 <div class="buttonrow">${rows.length<=150?button('print-sheet',tr('Print sheet','打印补测单'),'btn primary'):''}${chunks(rows).map((a,i)=>button('repeat-csv:'+i,icon('down')+tr('Blank runs','待填补测')+' · CSV'+(rows.length>500?' '+(i+1):''),'btn light')).join('')}</div>`:''}`,true);
}
export function workspaceAction(action,id){
 if(action.startsWith('return-')){returnAction(action,id);return true}
 if(action==='open-csv')openCsv();
 else if(action==='template')textCsv('Blank-trials.csv',template());
 else if(action==='original')offer(pack.desk);
 else if(action==='use-source'&&staged){
   selectDesk(staged);staged=null;close();s.render(true);
   if(desk.manual)alertText(tr('Opened locally. No model ran on this file.','已在本机打开，未对这份文件调用模型。'));
 }else if(action==='repeat-csv'||action==='print-sheet'){
   const snapshot=s.history[s.revision],rows=repeatRows(desk,snapshot.result);
   if(action==='repeat-csv'){
     const page=Number(id);
     textCsv('Repeats-V'+snapshot.revision+'-'+(page+1)+'.csv',repeatCsv(chunks(rows)[page]));
   }else{
     if(!rows.length||rows.length>150)return true;
     const el=document.createElement('article');el.id='printSheet';el.innerHTML=printable(snapshot,rows);
     document.body.appendChild(el);
     close();
     try{window.print()}finally{el.remove()}
   }
 }else return false;
 return true;
}
