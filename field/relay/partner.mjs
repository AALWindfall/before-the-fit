// One-way blank assignment in the link. No networking or automatic reply.
// Real work starts only after validating the ticket. A rehearsal stays isolated.
import demoPlan from './example/Plan.json';
import {checkPlan,readFragment,makeReply,replyText} from './link.mjs';
import {intervals} from './crossing.mjs';
const el=id=>document.getElementById(id);
const app=el('app');
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opts=new URLSearchParams(location.search);
let zh=opts.get('lang')==='zh',plan,exercise=false,rows=[],response=null,error=false,working=false;
let initHash=location.hash;
const tr=(e,c)=>zh?c:e;
const mmm=r=>esc(r.length)+'<small> mm</small>';
const badge=()=>plan?'<span class="batch">V'+plan.revision+' · '+plan.key.slice(0,8).toUpperCase()+'</span>':'';
const title=()=>exercise?tr('A two-reading exercise','两条读数小练习'):plan?.demo?tr('Practice sheet','模拟补测单'):tr('Repeat sheet','补测单');
const icon=(name,w=18)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({
 arrow:'<path d="M4 12h16M14 6l6 6-6 6"/>',tick:'<path d="m5 12 5 5L20 7"/>',copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 15V5a2 2 0 012-2h9"/>',
 save:'<path d="M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 018 0v3m-4 4v3"/>',
 timer:'<circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v4m0 8 4-4m1-3 2-2"/>',
 pen:'<path d="m5 15-1 5 5-1L21 7l-4-4ZM13 7l4 4"/>',
 up:'<path d="M4 16v4h16v-4M12 3v12M7 8l5-5 5 5"/>'})[name]+'</svg>';
const brand='<svg width="34" height="34" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#284bc5"/><g stroke="#fff" stroke-width="1.6" stroke-linecap="round"><path d="M9 8H31M20 8L28 26M20 8L13 25"/><path d="M9 28Q20 36 31 26" stroke-dasharray="1.5 3"/><circle cx="13" cy="25" r="3.2"/></g><circle cx="28" cy="26" r="4.5" fill="#ffa26b"/></svg>';
const btn=(id,t,cl='btn')=>'<button type="button" id="'+id+'" class="'+cl+'">'+t+'</button>';
const filled=r=>r.cycles||r.seconds||r.note;
const checking=r=>r.helper&&Object.values(r.helper).some(Boolean);
const countInfo=()=>rows.filter(r=>r.cycles&&r.seconds).length+' / '+rows.length;
const header=()=>'<header><div class="brand">'+brand+'Before the Fit</div>'+btn('lang',zh?'EN':'中文','small')+'</header>';
const foot=()=>'<footer>'+icon('lock',15)+'<span>'+tr('No upload or autosave. Share only with your partner.','页面不上传、不自动保存。请只交给你的搭档。')+'</span></footer>';
const heading=(h,t)=>'<div class="kicker">'+title()+badge()+'</div><h1>'+h+'</h1><p class="intro">'+t+'</p>';
const privacy=()=>exercise?'':tr('No names or IDs. Once you generate a reply, check it before sharing.','请勿填写姓名和学号。生成回单后先检查，再自行发给同伴。');
function noteCard(){
 return `<aside class="slip">
   <div class="sliptitle"><b>${icon('pen',16)} ${tr('Partner’s note','搭档的纸条')}</b><span>${tr('Simulated','模拟数据')}</span></div>
   <div class="paperline"><b>850 mm</b><span>${tr('20 cycles','20 周期')}</span><b>36.98 s</b></div>
   <div class="paperline"><b>450 mm</b><span>${tr('20 cycles','20 周期')}</span><b>26.93 s</b></div>
   <div class="paperline skipped"><b>750 mm</b><span>${tr('No reading','还没测')}</span><span>—</span></div>
 </aside>`;
}
function field(row,i,k,name,kind){
 const id=k+'-'+row.id;
 return `<label for="${id}"><span>${name}</span><input id="${id}" type="text" data-index="${i}" data-field="${k}" aria-label="${row.id+' '+name}" inputmode="${kind}" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(row[k])}" placeholder="${k==='note'?tr('Optional, one line','选填，仅一行'):'—'}"></label>`;
}
function controls(row,i){
 const values=row.helper||{start:'',stop:'',stride:''};
 const pick=(name,label,options)=>'<label>'+label+'<select id="'+name+'-'+row.id+'" data-i="'+i+'" data-f="'+name+'">'+[['',name==='start'?'—':tr('Choose','请选择')],...options].map(([v,l])=>'<option value="'+v+'" '+(values[name]===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label>';
 return `<details class="counter" ${row.expanded?'open':''} data-row="${i}"><summary>${icon('timer',15)} ${tr('Count check','核对周期')}</summary>
 <p>${tr('Count each crossing in the chosen direction(s) once. Start and stop at the centre.','在中线启停，按所选方向逐次报数，不漏数、不跳号。')}</p>
 <div class="selects">${pick('start',tr('At start','起表报数'),[['0','0'],['1','1']])}
   <label>${tr('At stop','停表报数')}<input id="stop-${row.id}" data-i="${i}" data-f="stop" inputmode="numeric" autocomplete="off" value="${esc(values.stop)}" placeholder="—"></label>
   ${pick('stride',tr('Crossings','计数方向'),[['1',tr('One way','只数同向')],['2',tr('Both ways','双向都数')]])}</div>
 <div class="calc" id="math-${i}" role="status">${equation(i)}</div></details>`;
}
function equation(i){
 const r=rows[i],h=r.helper||{},v=intervals(h.start,h.stop,h.stride);
 if(!checking(r))return tr('Fill all three fields if you know them.','知道起点、终点和方向后再算。');
 const clear=btn('clear-'+i,tr('Clear count check','清除试算'),'small');
 if(!v)return (h.start&&h.stop&&h.stride?tr('Stop must be greater than start. Use up to six digits.','停表报数应大于起表报数，最多六位数字。'):tr('Fill all three fields or clear the check.','请填完三项，或清除试算。'))+clear;
 const math='<b>('+h.stop+' − '+h.start+') ÷ '+h.stride+' = '+v.n+'</b> '+tr('cycles','周期');
 if(!v.whole)return math+'<p class="half">'+tr('Half cycle included. Check the endpoints. Do not round.','包含半个周期，请核对起止点，不能直接取整。')+'</p>'+clear;
 const mismatch=r.cycles&&Number(r.cycles)!==v.n;
 const actions='<div class="countActions">'+btn('calc-'+i,tr('Use this count','填入周期数'),'small blue')+clear+'</div>';
 return math+(mismatch?'<p class="half">'+tr('The entered count differs. Check the reading.','与已填周期数不符，请核对。')+'</p>':'')+actions;
}
function rowHTML(row,i){
 return `<article class="entry" id="row-${i}">
 <div class="numbers"><div class="id"><small>${row.id}</small><b>${mmm(row)}</b></div>
 ${field(row,i,'cycles',tr('Full cycles','完整周期数'),'numeric')}
 ${field(row,i,'seconds',tr('Total (s)','总时间（秒）'),'decimal')}</div>
 ${exercise?'':'<div class="extras">'+field(row,i,'note',tr('Note','备注'),'text')+controls(row,i)+'</div>'}
 </article>`;
}
const openFileButton=()=>btn('open',icon('up')+tr('Open a Plan.json file','打开 Plan.json 补测单'),'small blue');
function edit(){
 return heading(exercise?tr('Two readings. Three lines.','三行表格，两次补测。'):tr('Record the repeats','记录这次补测'),
 exercise?tr('Copy the two readings below to the matching lengths. Leave the unmeasured line blank.','按摆长填入纸条上的读数，没测的留空。'):
 tr('Enter the total time for each run. Leave unmeasured rows entirely blank.','按编号记录总时间。没有测的行请整行留空。'))+
 (exercise?noteCard():'')+`<div class="formTitle"><strong>${tr('Repeat sheet','补测记录')}</strong><span id="progress">${countInfo()}</span></div>
 <div class="entries">${rows.map(rowHTML).join('')}</div>
 <div role="alert" id="error" hidden></div>
 <div class="actions">${btn('prepare',tr('Check & prepare reply','核对并生成回单')+icon('arrow'),'btn primary')}</div>
 ${exercise?'':'<p class="micro">'+privacy()+'</p>'}`;
}
function showReply(){
 const done=response.readings,missing=rows.filter(r=>!done.some(t=>t.id===r.id));
 const fields=done.map(r=>`<div class="data"><b><small class="run">${esc(r.id)}</small>${mmm(r)}</b><span>${esc(r.cycles)} ${tr('cycles','周期')}</span><b>${esc(r.seconds)} s</b>${r.note?'<div class="note">'+esc(r.note)+'</div>':''}</div>`).join('');
 return heading(tr('Ready to return','回单已生成'),tr('Check the numbers, then send the code or JSON file yourself.','请核对下面的数值，再把回传码或文件发给搭档。'))+
 `<div class="receipt"><div class="head"><span>${icon('tick',17)} ${tr('Recorded','已记录')}</span><b>${done.length} / ${rows.length}</b></div>${fields}
 ${missing.length?'<div class="left"><b>'+tr('Still needed','还缺')+'</b> '+missing.map(r=>'<span>'+esc(r.length)+' mm · '+esc(r.id)+'</span>').join(tr(', ','，'))+'</div>':''}</div>
 <div class="actions">${btn('copy',icon('copy')+tr('Copy return code','复制回传码'),'btn primary')}
 ${btn('save',icon('save')+tr('Save JSON','保存文件'),'btn')}</div>
 <div id="msg" role="status"></div>
 <details class="plain"><summary>${tr('Select the code manually','手动选取回传码')}</summary>
 <textarea id="reply" rows="4" aria-label="${tr('Return code','回传码')}" readonly>${replyText(response)}</textarea></details>
 <div class="tail">${btn('back',icon('pen',15)+tr('Edit readings','修改读数'),'small blue')}<span class="stamp">${response.digest.slice(0,12)}</span></div>`;
}
function empty(){
 return `<div class="kicker">${tr('Partner copy','搭档端')}</div><h1>${tr('Open a repeat sheet','打开补测单')}</h1>
 ${error?'<div role="alert" id="error">'+tr('This sheet is incomplete or changed. Ask for the original link or Plan.json.','补测单不完整或有变动，请让同伴重发原链接或 Plan.json。')+'</div>':''}
 <p class="intro">${tr('Use the link from your partner, or open the empty sheet they sent you.','可直接使用搭档分享的链接，或在这里选择发来的空白补测单。')}</p>
 <div class="actions">${openFileButton()}${btn('exercise',tr('Try two readings','先试填两条')+icon('arrow',16),'btn primary')}</div>`;
}
function render(top=true){
 document.documentElement.lang=zh?'zh-Hans':'en';
 document.title=title()+' · Before the Fit';
 app.innerHTML=header()+'<main>'+(plan?(response?showReply():edit()):empty())+'</main>'+foot();
 if(top)window.scrollTo(0,0);
}
async function load(p,training=false){
 const validated=await checkPlan(p);
 plan=validated;exercise=training;
 rows=plan.slots.map(s=>({...s,cycles:'',seconds:'',note:''}));
 response=null;error=false;render();
}
function showError(e){
 const messages={
  empty:tr('Enter at least one complete reading.','请至少填完一条读数。'),
  cycles:tr('Enter a positive whole cycle count.','请填写正整数个完整周期。'),
  seconds:tr('Enter positive seconds with a decimal point.','请填写大于零的秒数，小数点用英文句点。'),
  note:tr('Keep the note on one line, up to 240 characters.','备注限一行，最多 240 个字符。'),
  incompleteCount:tr('Complete the count check or clear it to enter cycles manually.','请补全报数和方向，或清除试算后手动填写。'),
  invalidCount:tr('Enter a stop count greater than the start, up to six digits.','停表报数应大于起表报数，最多六位数字。'),
  halfCount:tr('This run includes a half cycle. Check both endpoints and the direction before continuing.','本次试算含半个周期，请核对起止报数和方向，不能取整。'),
  differentCount:tr('Check the result, then use this count or clear the check for manual entry.','核对后请点“填入周期数”。如需手填，请先清除试算。'),
  practice:tr('Check the lengths and both times against the note. Leave 750 mm blank.','请对照纸条核对摆长、周期数和秒数。750 mm 这一行应当留空。')
 };
 const text=(e.id?e.id+' · ':'')+(messages[e.code]||tr('Could not read this sheet. Check your source.','无法读取这份补测单，请核对输入。'));
 const b=el('error');if(!b){error=true;render();return}
 b.hidden=false;b.textContent=text;
 const target=e.id&&el((e.field||e.code)+'-'+e.id);
 if(target){
   const article=target.closest('article');
   if(e.field)article.querySelector('.counter').open=true;
   article.after(b);target.setAttribute('aria-invalid','true');target.setAttribute('aria-describedby','error');target.focus();
 }
 b.scrollIntoView({block:'nearest'});
}
function clearError(){
 const marked=app.querySelector('[aria-describedby="error"]');
 if(marked){marked.removeAttribute('aria-invalid');marked.removeAttribute('aria-describedby')}
 el('error').hidden=true;
}
// A partially filled check is still work in progress. Never discard it or
// replace a handwritten count automatically. Helper inputs stay on this device.
function checkCount(r){
 if(!checking(r))return;
 const {helper:h,id}=r;
 const missing=['start','stop','stride'].find(k=>!h[k]);
 if(missing)throw {code:'incompleteCount',id,field:missing};
 const v=intervals(h.start,h.stop,h.stride);
 if(!v)throw {code:'invalidCount',id,field:'stop'};
 if(!v.whole)throw {code:'halfCount',id,field:'stop'};
 if(Number(r.cycles)!==v.n)throw {code:'differentCount',id,field:'cycles'};
}
async function prepare(){
 clearError();
 rows.forEach(checkCount);
 const list=rows.filter(filled).map(({id,length,cycles,seconds,note})=>({id,length,cycles,seconds,note}));
 const packet=await makeReply(plan,list);
 if(exercise){
   const right=[['R001','26.93'],['R003','36.98']];
   if(list.length!==2||right.some(([id,t],i)=>list[i].id!==id||Number(list[i].cycles)!==20||Number(list[i].seconds)!==Number(t)))throw {code:'practice'};
 }
 response=packet;render();
}
function manualCopy(){
 $('.plain').open=true;const text=el('reply');text.focus();text.select();text.setSelectionRange(0,text.value.length);
 el('msg').textContent=tr('Select and copy the full code below.','请长按复制下方的完整回传码。');
}
async function copy(){
 try{
   await navigator.clipboard.writeText(el('reply').value);
   el('msg').textContent=tr('Copied. Paste the code in your message.','已复制，请粘贴给搭档。');
 }catch{manualCopy()}
}
function save(){
 const link=document.createElement('a');
 const url=URL.createObjectURL(new Blob([JSON.stringify(response,null,2)+'\n'],{type:'application/json'}));
 link.href=url;link.download='Reply.json';document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),15000);
}
function loadFile(){
 const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
 input.onchange=async()=>{
  const file=input.files?.[0];if(!file||plan)return;
  try{
   if(file.size>50000)throw Error('size');
   await load(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())));
  }catch{error=true;render()}
 };
 input.click();
}
app.addEventListener('input',e=>{
 const {index,field,i,f}=e.target.dataset;
 if(field){
   rows[index][field]=e.target.value;
   el('progress').textContent=countInfo();clearError();
   if(field==='cycles'&&checking(rows[index]))el('math-'+index).innerHTML=equation(index);
 }else if(f){
   (rows[i].helper||={})[f]=e.target.value;
   clearError();el('math-'+i).innerHTML=equation(i);
 }
});
app.addEventListener('toggle',e=>{
 const i=e.target.dataset.row;
 if(i!=null&&rows[i])rows[i].expanded=e.target.open;
},true);
app.addEventListener('click',async e=>{
 const id=e.target.closest('button')?.id;
 if(!id||working)return;
 working=true;
 try{
  if(id==='lang'){zh=!zh;render(false)}
  if(id==='open')loadFile();
  if(id==='exercise')await load(demoPlan,true);
  if(id==='prepare')await prepare();
  if(id==='back'){response=null;render()}
  if(id==='copy')await copy();
  if(id==='save')save();
  if(id.startsWith('clear-')){
    const i=Number(id.slice(6)),r=rows[i];
    r.helper={};clearError();
    for(const input of el('row-'+i).querySelectorAll('[data-f]'))input.value='';
    el('math-'+i).innerHTML=equation(i);el('cycles-'+r.id).focus();
  }
  if(id.startsWith('calc-')){
    const i=Number(id.slice(5)),r=rows[i],h=r.helper,v=intervals(h.start,h.stop,h.stride);
    if(v?.whole){
      const target=el('cycles-'+r.id);target.value=String(v.n);target.dispatchEvent(new Event('input',{bubbles:true}));
      target.focus();
    }
  }
 }catch(err){showError(err)}finally{working=false}
});
// Never silently switch a partially filled sheet when a second fragment opens in the same tab.
async function start(){
 const fragment=location.hash;
 try{
   if(fragment==='#try'||(!fragment&&opts.get('try')==='1'))return await load(demoPlan,true);
   if(fragment)return await load(await readFragment(fragment));
   render();
 }catch{error=true;render()}
}
addEventListener('hashchange',()=>{
 if(location.hash===initHash)return;
 if(rows.some(r=>filled(r)||checking(r))){
   const old=new URL(location.href);old.hash=initHash;
   try{history.replaceState(null,'',old)}catch{}
   const msg=el('msg')||el('error');msg.hidden=false;
   msg.textContent=tr('Current sheet kept. Open the new link in a separate tab.','已保留当前读数，请在新标签页打开另一张补测单。');msg.scrollIntoView({block:'center'});
   return;
 }
 initHash=location.hash;plan=null;rows=[];exercise=false;response=null;error=false;start();
});
start();
