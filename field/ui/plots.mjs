import {state as s,tr,esc,number} from './base.mjs';
const grid=(w,h,step=16)=>`<defs><pattern id="squares" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M${step} 0H0V${step}" fill="none" stroke="#697eaf" stroke-width=".8" stroke-opacity=".21"/></pattern></defs><rect x="0" y="0" width="${w}" height="${h}" fill="url(#squares)"/>`;
export function rack(p,focus,target) {
  const groups=p.lengths,n=groups.length;
  if(n>9||n<1)return `<div class="listRack">${groups.map(b=>`<button data-act="length:${b.mm}"><b>${b.mm} mm</b><span>${b.use.length} / ${target}</span></button>`).join('')}</div>`;
  const height=232,width=476,dx=412/Math.max(n-1,1),max=groups.at(-1).mm;
  const active=groups.findIndex(b=>b.mm===focus);
  const rank=groups.map((b,i)=>{
    const x=n===1?238:32+dx*i, y=20+144*b.mm/max;
    const hot=i===active,fill=hot?'url(#hotBob)':b.gap?'#f6f8ff':'url(#inkBob)';
    const stroke=hot?'#e7582b':'#3456d6';
    const dash=b.gap?' stroke-dasharray="3 3"':'';
    const amount=b.use.length;
    const balls=Array.from({length:Math.min(5,target)},(_,j)=>`<circle cx="${x+(j-(Math.min(5,target)-1)/2)*10}" cy="218" r="3.2" fill="${j<amount?stroke:'#fafbff'}" stroke="${stroke}" opacity="${j<amount?1:.53}"/>`).join('');
    const swing=hot?`<path d="M${x-26} ${y-3}q26 6 52 0" stroke="#e7582b" fill="none" opacity=".8" stroke-dasharray="2 3"/><path d="M${x-25} ${y-3}L${x} 20l25 ${y-23}" stroke="#e7582b" stroke-width="1" stroke-dasharray="3 4" opacity=".47" fill="none"/><circle cx="${x}" cy="${y}" r="16" stroke="#e7582b" fill="none" opacity=".34"/>`:'';
    return `<g class="lengthPick" data-act="length:${b.mm}" tabindex="0" role="button" aria-label="${b.mm} mm, ${amount} / ${target}"><title>${b.mm} mm · ${amount} / ${target}</title><rect class="pickArea" x="${x-Math.min(32,dx/2)}" y="0" width="${Math.min(64,dx)}" height="232" rx="5" fill="transparent"/>${swing}
    <line x1="${x}" y1="20" x2="${x}" y2="${y-9}" stroke="${stroke}" stroke-width="${hot?2:1.35}"${dash}/>
    <circle cx="${x}" cy="20" r="3.25" fill="#20305b"/><circle cx="${x}" cy="${y}" r="10" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>
    <path d="M${x-5} ${y-3}q2-4 6-3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".66"/>
    <text x="${x}" y="201" fill="${hot?'#bc3c1a':'#253668'}" font-size="14" font-weight="700" text-anchor="middle">${b.mm}</text>
    ${target<=5?balls:`<text text-anchor="middle" x="${x}" y="222" fill="${stroke}" font-size="12">${amount}/${target}</text>`}</g>`;
  }).join('');
  return `<svg class="rack" role="group" viewBox="0 0 476 232" aria-label="${tr('Included trials by length','各摆长采纳数')}"><defs><radialGradient id="inkBob" cx="30%" cy="22%" r="89%"><stop stop-color="#7997ff"/><stop offset=".6" stop-color="#365ad5"/><stop offset="1" stop-color="#233b9b"/></radialGradient><radialGradient id="hotBob" cx="30%" cy="22%" r="89%"><stop stop-color="#ffae69"/><stop offset=".58" stop-color="#f46531"/><stop offset="1" stop-color="#ce4219"/></radialGradient></defs>${grid(width,height,14)}
  <path d="M15 20H461M15 16H461" fill="none" stroke="#41537e" stroke-width="1.1"/><path d="M20 15l-4-6m10 6-4-6m10 6-4-6m415 6-4-6m10 6-4-6m10 6-4-6" stroke="#41537e"/>
  ${rank}</svg>`;
}
export function trend(result){
  const points=result.points.filter(p=>p.meanT2!=null);
  if(!points.length)return `<p>${tr('Keep a complete row to plot it.','采纳一条完整记录后可绘图。')}</p>`;
  const xs=points.map(p=>p.mm/1000),ys=points.map(p=>p.meanT2);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const x=v=>52+(v-xmin)/(xmax-xmin||1)*384,y=v=>196-(v-ymin)/(ymax-ymin||1)*160;
  const f=v=>result.slope*v+result.intercept;
  const line=result.slope!=null?`<path d="M${x(xmin)} ${y(f(xmin))}L${x(xmax)} ${y(f(xmax))}" fill="none" stroke="#3152d0" stroke-width="2.5"/>`:'';
  return `<svg role="img" class="trend" viewBox="0 0 476 236" aria-label="${tr('Fit of mean squared period against length','平均周期平方与摆长的线性拟合')}">${grid(476,236,15)}
    <path d="M40 18V208H452" stroke="#283968" fill="none"/><g font-size="12" fill="#465373"><text x="7" y="13">T² (s²)</text><text x="422" y="230">L (m)</text>
    ${[0,.5,1].map(v=>`<text x="5" y="${y(ymin+v*(ymax-ymin))+4}">${number(ymin+v*(ymax-ymin),2)}</text>`).join('')}
    ${[0,.5,.87].map(v=>`<text text-anchor="middle" x="${x(xmin+v*(xmax-xmin))}" y="229">${number(xmin+v*(xmax-xmin),2)}</text>`).join('')}</g>
    ${line}${points.map(p=>`<circle cx="${x(p.mm/1000)}" cy="${y(p.meanT2)}" r="6" stroke="white" stroke-width="1.75" fill="#e35628"><title>${p.mm} mm · ${number(p.meanT2,5)} s²</title></circle>`).join('')}</svg>`;
}
export function waveform(r) {
 const pts=r.subset;
 if(!pts.length)return '<p>'+tr('There are no readings in this window.','这段时间没有读数。')+'</p>';
 const width=950,height=264,left=46,right=926,top=26,bottom=218;
 const x0=pts[0].time,x1=pts.at(-1).time,span=x1-x0||1;
 const x=v=>left+(right-left)*(v-x0)/span;
 const max=Math.ceil(Math.max(1,...pts.map(p=>Math.abs(p.angle))));
 const y=v=>122-89*v/max;
 const axis=Array.from({length:7},(_,i)=>`<text font-size="13.5" x="${x(x0+i*span/6)}" y="248" text-anchor="middle">${number(x0+i*span/6,1)}s</text><path stroke="#8ca7f3" opacity=".2" d="M${x(x0+i*span/6)} 17v203"/>`).join('');
 const coords=pts.map(p=>number(x(p.time),2)+','+number(y(p.angle),2)).join(' ');
 const a=r.head?x(r.head.time):left,b=r.foot?x(r.foot.time):right;
 const time=s.event,active=r.events[time];
 const markers=r.events.map((e,i)=>{
   const hit=i===time,edge=i===s.offset||i===s.offset+r.n;
   return `<g  data-act="event:${i}" style="cursor:pointer"><title>#${i+1} · ${number(e.time,6)} s</title><circle cx="${x(e.time)}" cy="122" r="10" fill="transparent"/>${hit?`<path d="M${x(e.time)} 20V225" stroke="#f5ae68" stroke-dasharray="4 3"/>`:''}<circle cx="${x(e.time)}" cy="122" r="${hit?6:edge?4:3.3}" fill="${hit?'#ffb26a':edge?'white':'#b2d9ff'}" stroke="#142045" stroke-width="1"/>${hit?`<text x="${x(e.time)>820?x(e.time)-10:x(e.time)+10}" text-anchor="${x(e.time)>820?'end':'start'}" y="18" fill="#ffbf82" font-size="15">#${i+1}   ${number(e.time,4)} s</text>`:''}</g>`;
 }).join('');
 return `<svg class="scopeChart" role="img" aria-label="${tr('Recorded angle in degrees over time in seconds','实测角度与时间曲线')}" viewBox="0 0 ${width} ${height}"><defs><clipPath id="picked"><rect x="${a}" y="0" width="${Math.max(0,b-a)}" height="${height}"/></clipPath></defs>
   <g fill="#c3d4ff">${axis}<g font-size="13"><text x="30" y="37" text-anchor="end">${max}°</text><text x="30" y="126" text-anchor="end">0°</text><text x="30" y="216" text-anchor="end">−${max}°</text></g></g>
   <path d="M46 122H926" stroke="#94afe6" stroke-dasharray="4 4"/>
   <polyline points="${coords}" fill="none" stroke="#778ebf" opacity=".64" stroke-width="1.5" stroke-linejoin="round"/>
   <polyline points="${coords}" fill="none" stroke="${r.events.length?'#86c7ff':'#ffc994'}" clip-path="url(#picked)" stroke-width="2" stroke-linejoin="round"/>
   ${markers}</svg>`;
}
