// Send just an empty task list. Replies never travel in URLs.
import {state as s,tr,esc,button,icon,modal,download,href,$} from './base.mjs';
import {issuePlan,fragment,blankSheet,parseReply} from '../relay/link.mjs';
import {qrMarkup} from '../tooling/code-image.mjs';

const host='https://aalwindfall.github.io/before-the-fit/partner.html';
const short=p=>p.key.slice(0,8).toUpperCase();
const word=p=>p.demo?tr('Practice sheet','模拟补测单'):tr('Repeat sheet','补测单');
const language=()=>s.zh?'?lang=zh':'';
const offline=()=>location.protocol==='file:'&&/\/index\.html$/i.test(location.pathname);
const openApp=()=>offline()?'./partner.html':host;
const summary=p=>`<div class="ticketLabel"><strong>${word(p)} · V${p.revision}</strong><span class="mono">${short(p)}</span></div>
 <div class="ticketLengths">${p.slots.map(x=>'<span>'+x.id+' · <b>'+x.length+' mm</b></span>').join('')}</div>`;
const warn=()=>'<div id="returnWarning" role="alert" class="returnWarning" hidden></div>';
export function exchangeButtons(compact=false){
 const style=compact?'link':'btn light';
 return `<div class="buttonrow exchangeButtons">
  ${button('return-send',icon('arrow',16)+tr('Send blank sheet','发给搭档'),style)}
  ${button('return-inbox',icon('up',16)+tr('Read reply','接收回单'),style)}
 </div>`;
}
export async function shareSheet(sheet,valid){
 const plan=sheet.ticket=await issuePlan(sheet.source,sheet.history);
 if(!valid())return;
 const url=host+language()+fragment(plan);
 const code=qrMarkup(url),shortLink=url.length<1850;
 const open=shortLink?openApp()+language()+fragment(plan):openApp()+language();
 sheet.partnerUrl=shortLink?url:null;
 modal(tr('Send a blank sheet','发一张空白补测单'),`<div class="transmit ${code?'':'noQR'}">
  ${code?'<figure>'+code+'<figcaption>'+tr('Scan online · download files below for offline use','联网扫码填写 · 离线请在下方下载文件')+'</figcaption></figure>':''}
  <div>${summary(plan)}
    <p>${tr('Your partner sees the empty slots and a review code. Earlier times, notes and choices stay here.','搭档只会看到空白的补测任务和核对码。原计时、备注和取舍留在本机。')}</p>
    ${sheet.base.result.open?'<p class="notice warn">'+tr('Review pending decisions first. A revised plan needs a new link.','原记录仍有待定项，请先核对。修订后需另发新链接。')+'</p>':''}
    ${shortLink?`<div class="buttonrow">${button('return-copy-link',icon('file',16)+tr('Copy link','复制链接'),'btn primary')}
       ${href(open,tr('Open partner view','打开搭档端'))}</div>
      <div id="copyState" role="status" class="micro"></div>
      <details class="transferMore"><summary>${tr('Select the full link','手动选取链接')}</summary>
       <textarea readonly id="partnerLink" aria-label="${tr('Link to the blank sheet','空白补测单链接')}" rows="3">${esc(url)}</textarea></details>`:
      '<p>'+tr('This plan is long. Share the JSON file and open it in the partner view.','这份补测单较长，请把 JSON 文件发给搭档。打开搭档端后选择文件。')+'</p>'+href(open,tr('Open partner view','打开搭档端'))}
  </div></div>
  <details class="transferMore options" ${!shortLink?'open':''}><summary>${tr('Offline files & spreadsheet entry','离线文件与 Excel 填写')}</summary>
  <p>${tr('Opening a QR link needs a network. Offline, save both files here and open Plan.json inside partner.html. Or fill only cycles, seconds and note in the keyed CSV and return it as UTF-8. Keep revision and plan intact.','首次扫码需联网。离线时把下方两个文件给搭档，用浏览器打开 partner.html，再选择 Plan.json。也可用 Excel 只填 CSV 的 cycles、seconds、note 三列，另存为 UTF-8 CSV，保留版本和核对码。')}</p>
  <div class="buttonrow">${button('return-app',icon('down')+'partner.html','btn light')}
  ${button('return-ticket',icon('down')+'Plan.json','btn light')}
  ${button('return-sheet',icon('down')+tr('Keyed CSV','带核对码的 CSV'),'btn light')}
  ${href(openApp()+language(),tr('Partner page','搭档端'))}</div></details>
  <p class="micro">${tr('Anyone with the link can read the blank plan. Save your original decision log before closing the notebook. Only send the blank sheet.','拿到链接的人都能查看空单。关闭前请自己保存原决定记录，只把空单给搭档。')}</p>
  ${warn()}<div class="modalActions">${button('return-original',tr('Keep my decision log','保存我的原决定'),'link')}
   ${button('return-inbox',tr('Read reply','接收回单')+icon('arrow',15),'btn primary')}</div>`,true);
}
export async function inbox(sheet,valid){
 const plan=sheet.ticket=await issuePlan(sheet.source,sheet.history);
 if(!valid())return;
 modal(tr('Read a partner reply','接收搭档回单'),`<div class="inbox">
  ${summary(plan)}
  <p>${tr('Paste the return code, or choose Reply.json or the keyed CSV. Blank rows stay open. Each received reading still needs your decision.','粘贴回传码，或选择 Reply.json 或带核对码的 CSV。未测的行仍留空，每条读数都要由你核对。')}</p>
  <label for="partnerReply">${tr('Return code','回传码')}</label>
  <textarea id="partnerReply" rows="3" spellcheck="false" autocomplete="off" maxlength="1600000" placeholder="BTF-R1.…"></textarea>
  <div class="buttonrow">${button('return-read',tr('Check code','核对回传码')+icon('arrow',15),'btn primary')}
   ${button('return-select',icon('up',16)+tr('Open a file','选择回单文件'),'btn light')}</div>
  ${warn()}<p class="micro">${tr('The review code detects a different sheet. Confirm who sent the readings and check their values against the source.','核对码可以识别串单。请另行确认发件人和原始读数。')}</p>
  ${button('return-send',tr('Get a blank sheet','还没有空单？发给搭档'),'link')}</div>`);
}
export async function copyLink(sheet){
 if(!sheet.partnerUrl)return;
 try{
  await navigator.clipboard.writeText(sheet.partnerUrl);
  $('#copyState').textContent=tr('Copied. Paste the link for your partner.','已复制，粘贴给搭档即可。');
 }catch{
  const link=$('#partnerLink');if(!link)return;
  link.closest('details').open=true;link.focus();link.select();link.setSelectionRange(0,link.value.length);
  $('#copyState').textContent=tr('Copy the selected link.','请复制已选中的链接。');
 }
}
export async function saveSheet(sheet){
 const text=await blankSheet(sheet.ticket);
 download('Repeats-V'+sheet.ticket.revision+'-'+short(sheet.ticket)+'.csv',text,'text/csv;charset=utf-8');
}
export function chooseReturn(sheet,apply){
 const box=$('#partnerReply'),input=document.createElement('input');
 input.type='file';input.accept='.csv,.json,text/csv,application/json';
 input.onchange=()=>{
  const file=input.files?.[0];
  if(!file||!$('#drawer').open||$('#partnerReply')!==box)return;
  apply(async()=>{
   if(file.size>1600000)throw {code:'format'};
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
   return parseReply(sheet.ticket,text);
  },box);
 };
 input.click();
}
export function readCode(sheet){
 const text=$('#partnerReply').value;
 if(!text.trim())throw {code:'needCode'};
 return parseReply(sheet.ticket,text);
}
export function transferWarning(code){
 return ({
   spark:tr('Choose an unedited local Spark capture for this exact reply. Your choices are unchanged.','请选择这张回单对应的本地星火原始记录。现有取舍不变。'),
   otherPlan:tr('Different review. Nothing was imported. Ask for the reply to this sheet or open the matching sealed version.','回单属于另一份复核记录，未导入任何读数。请找搭档要这张单的回执，或先打开对应的封存版。'),
   header:tr('Use the keyed CSV under Send blank sheet. A five-column sheet has no review code.','请使用“发给搭档”里的带码 CSV。原来的五列表没有核对码。'),
   duplicate:tr('This run appears twice. Leave one row per run.','编号重复，每条补测只能出现一次。'),
   length:tr('The length no longer matches this run.','摆长与补测单上的编号不符。'),
   unknown:tr('This run is not on the sheet.','原补测单里没有这个编号。'),
   checksum:tr('The reply changed. Ask for the original return code or file.','回单有变动，请重新复制完整回传码或选择原文件。'),
   format:tr('Use the complete return code, Reply.json or the keyed CSV.','请使用完整的回传码、Reply.json 或带码 CSV。'),
   needCode:tr('Paste the return code first, or choose a file.','请先粘贴回传码，或选择回单文件。')
 })[code];
}
