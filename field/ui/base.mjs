import {gunzipSync,strFromU8} from 'fflate';
import {archiveCycles} from '../camera/identity.mjs';
import {start} from '../review.mjs';
export const $=s=>document.querySelector(s);
export const pack=JSON.parse(strFromU8(gunzipSync(Uint8Array.from(atob($('#pack').textContent),c=>c.charCodeAt(0)))));
$('#pack').remove();
export const {studies,camera}=pack;
export let desk=pack.desk;
export function selectDesk(data){
 desk=data;
 Object.assign(state,{draft:start(data,data.demo,archiveCycles(data)?1:3),history:[],focus:data.demo?'F3':data.rows[0].id,revision:null,challenge:data.demo,view:'notes',askId:null,askLimit:3,lastAdvance:-1e5});
}
const hash=location.hash.toLowerCase(),options=new URLSearchParams(location.search);
export const lesson=pack.lesson||pack.desk;
export const state={
 windowCycles:20,windowId:'C04',pairChoice:'',askId:null,askLimit:3,budget:3,batch:'L05',questionId:null,rehearsal:null,
 zh:options.get('lang')==='zh'||hash==='#zh',view:['#start','#proof','#relay','#queue','#ask','#bench'].includes(hash)?hash.slice(1):hash==='#count'?'count':hash==='#camera'?'camera':hash==='#study'||hash==='#u066'?'study':'notes',
 draft:start(desk),history:[],focus:desk.demo?'F3':desk.rows[0].id,revision:null,
 selectedLength:null,challenge:desk.demo,raw:false,busy:false,showModel:true,
 request:'T01',offset:0,cycles:20,dir:1,from:0,to:null,window:'default',event:0,
 selectedFile:camera.rows[0].file,custom:null,traceMode:'recorded',
 countId:'C006',countDraft:null,group:'fresh',record:'U066',list:'changed',entryHash:hash, step:0
};
export const tr=(en,zh)=>state.zh?zh:en;
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const number=(n,places=2)=>n==null||!Number.isFinite(n)?'—':n.toFixed(places);
export const count=n=>n.toLocaleString('en-US');
export const repo='https://github.com/AALWindfall/before-the-fit';
export const href=(link,title,cls='textlink')=>'<a class="'+cls+'" href="'+esc(link)+'" rel="noreferrer noopener" target="_blank">'+title+' '+icon('external',14)+'</a>';
export function icon(k,size=18) {
  const paths={
    check:'<path d="m4 12 5 5L20 6"/>',
    flip:'<path d="M4 7h15l-4-4m5 14H5l4 4"/>',
    reset:'<path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/>',
    next:'<path d="m9 5 7 7-7 7"/>',
    prev:'<path d="m15 5-7 7 7 7"/>',
    arrow:'<path d="M3 12h17m-6-6 6 6-6 6"/>',
    external:'<path d="M7 17 18 6M7 6h11v11"/>',
    down:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    up:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
    book:'<path d="M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 15q1-1 3-1h13M9 3v14m3-10h5"/>',
    scope:'<path d="M2 12h4l3-8 5 16 3-8h5"/>',
    cross:'<path d="m6 6 12 12M18 6 6 18"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
    play:'<path d="M7 4v16l13-8Z"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    unlock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.8-1m-3.8 8v3"/>',
    list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1" stroke-width="2.2"/>',
    bars:'<path d="M5 20V9m7 11V4m7 16v-8M2 20h20"/>',
    sheet:'<path d="M4 4h16v16H4zM4 10h16M4 15h16M10 10v10"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2" stroke-width="2"/>',
    layers:'<path d="m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
    spark:'<path d="M12 2v20M2 12h20M5 5l14 14M5 19 19 5"/>',
    minus:'<path d="M5 12h14"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',
    eye:'<path d="M2 12q10-16 20 0-10 16-20 0Z"/><circle cx="12" cy="12" r="3"/>',
    file:'<path d="M5 3h10l4 4v14H5ZM14 3v5h5M8 12h8m-8 4h6"/>',
    edit:'<path d="M4 16 16 4l4 4L8 20H4Zm9-9 4 4"/>',
    earth:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    dot:'<circle cx="12" cy="12" r="4" fill="currentColor"/>'
  };
  return '<svg class="ico" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[k]||'')+'</svg>';
}
export const button=(id,text,cls='btn',other='')=>'<button type="button" class="'+cls+'" data-act="'+esc(id)+'" '+other+'>'+text+'</button>';
export const iconbutton=(id,ico,title,disabled=false)=>button(id,icon(ico),'round','aria-label="'+esc(title)+'" title="'+esc(title)+'"'+(disabled?' disabled':''));
export const option=(value,text,active)=>'<option value="'+esc(value)+'"'+(active?' selected':'')+'>'+esc(text)+'</option>';
export function alertText(msg){
 const el=$('#toast');el.textContent=msg;el.classList.add('visible');
 clearTimeout(alertText.timer);alertText.timer=setTimeout(()=>el.classList.remove('visible'),4800);
}
export function say(text){$('#announce').textContent=text}
export function modal(title,content,wide=false) {
 const el=$('#drawer');
 el.className=wide?'wide':'';
 el.setAttribute('aria-labelledby','dialogHeading');
 el.innerHTML='<div class="dialogTop"><h2 id="dialogHeading">'+title+'</h2>'+iconbutton('close','cross',tr('Close','关闭'))+'</div><div class="dialogBody">'+content+'</div>';
 if(!el.open)el.showModal();
 el.scrollTop=0;
}
export const close=()=>$('#drawer').close();
export function download(name,bytes,type='application/octet-stream'){
 const url=URL.createObjectURL(new Blob([bytes],{type}));
 const link=document.createElement('a');link.href=url;link.download=name;
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
export const saveJSON=(file,v)=>download(file,JSON.stringify(v,null,2)+'\n','application/json');
export const code=v=>'<pre class="code">'+esc(typeof v==='string'?v:JSON.stringify(v,null,2))+'</pre>';
export const fact=(title,value)=>'<div class="fact"><span>'+title+'</span><b>'+value+'</b></div>';
export const eyebrow=s=>'<div class="eyebrow">'+s+'</div>';
export const chip=(s,type='')=>'<span class="chip '+type+'">'+s+'</span>';
export const noteType=s=>({clear:tr('Clear','正常'),uncertain:tr('Uncertain','存疑'),incident:tr('Incident','异常'),invalid:tr('Invalid','无效')})[s]||esc(s);
export const holdWord=x=>x?tr('Review','复核'):tr('Propose','候选');
export const choiceWord=s=>({open:tr('Open','待定'),use:tr('Keep','采纳'),hold:tr('Hold','暂缓'),block:tr('Missing','缺数')})[s];
export const whyWord=s=>({checked:tr('Reviewed','已核实'),unclear:tr('Unclear','依据不足'),interference:tr('Contact or motion','接触或移动'),timing:tr('Timing','计时'),count:tr('Count','计次'),other:tr('Other','其他'),example:tr('Staged choice','演示预填'),incomplete:tr('Incomplete','缺数据'),pending:tr('No decision','未决定')})[s];
export const stateName=()=>'Spark-X2.6 · 1.7B';
export const demoText=()=>archiveCycles(desk)?tr('Camera · timing only','摄像轨迹 · 仅供计时'):desk.demo?tr('Synthetic notebook','模拟记录本'):desk.manual?tr('Local CSV · manual','本机 CSV · 人工'):tr('Local CSV · Spark','本机 CSV · 星火');
export const renderHeader=(title,lead,control='')=>'<div class="heading"><div><h1>'+title+'</h1><p>'+lead+'</p></div>'+control+'</div>';
