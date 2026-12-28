// SimuFísica camera exports. Preserve every timestamp and the original source-line numbers.
import {assertThat,sha,canonical} from './review.mjs';
export const ANCHOR='L=45.8cm.txt';
export const DAMPED='31.2cm.txt';
export const SHORT='dados-quarto-esfera-37.3cm.txt';
export const LONG1='dados-quarto-esfera-63.3_v1cm.txt';
export const LONG2='dados-quarto-esfera-63.3_v2cm.txt';
export const DOI='https://doi.org/10.5281/zenodo.15569631';
export const credit='Marco Polo Moreno de Souza (2025), Pendulum Tracker – SimuFísica application data · CC BY 4.0';
export const DEFAULTS=[
  {file:SHORT,cycles:20},
  {file:ANCHOR,cycles:'all',from:0,to:60},
  {file:DAMPED,cycles:'all',from:300,to:null},
  {file:LONG1,cycles:20},
  {file:LONG2,cycles:20},
];
export function parseExport(text){
  assertThat(typeof text==='string'&&text.length<=3e6&&!text.includes('\0'),'Expected a small UTF-8 file.');
  const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
  assertThat(lines.length>=4 && lines.length<=50002,'Expected 2 to 50,000 measurements.');
  const semi=lines[0].includes(';');
  const split=s=>semi?s.trim().split(';'):s.trim().split(/\s+/);
  const heading=split(lines[0]).join(' '),units=split(lines[1]);
  assertThat(/^(?:Tempo|Time) (?:Angle|Ângulo) omega x y$/.test(heading),'Use original Pendulum Tracker TXT or CSV.');
  assertThat(['s degrees degrees/s','s graus graus/s'].includes(units.slice(0,3).join(' '))&&units.slice(3).every(x=>!x),'Expected seconds, degrees, degrees per second.');
  let prior=-1;
  return lines.slice(2).map((line,i)=>{
    const parts=split(line);
    assertThat(semi?parts.length===5&&parts[3]===''&&parts[4]==='':parts.length===3,'Column count at line '+(i+3));
    const [time,angle,omega]=parts.slice(0,3).map(v=>{
      const x=semi?v.replace(/^"([^"]*)"$/,'$1').replace(',','.'):v;
      assertThat(/^-?\d{1,7}\.\d{4}$/.test(x),'Expected four decimal places on line '+(i+3));
      return Number(x);
    });
    assertThat(time>=0 && time>prior,'Check time on line '+(i+3));
    prior=time;
    return {time,angle,omega,line:i+3};
  });
}
export function equalSeries(a,b) {
  return a.length===b.length&&a.every((p,i)=>p.time===b[i].time&&p.angle===b[i].angle&&p.omega===b[i].omega);
}
export function groupFiles(files){
  const out=[];
  for(const [name,series] of Object.entries(files)){
    let group=out.find(g=>equalSeries(files[g[0]],series));
    if(!group)out.push(group=[]);
    group.push(name);
  }
  return out;
}
export function crossings(series,dir=1){
  assertThat([1,-1].includes(dir),'Direction');
  const events=[];
  for(let i=1;i<series.length;i++){
    const a=series[i-1],b=series[i];
    if(!(a.angle*dir<0 && b.angle*dir>=0))continue;
    const frac=-a.angle/(b.angle-a.angle);
    events.push({time:a.time+(b.time-a.time)*frac,frame:a.line-3+frac,
      left:a.line,right:b.line,a0:a.angle,a1:b.angle,t0:a.time,t1:b.time});
  }
  return events;
}
export function observe(series,{cycles=10,offset=0,dir=1,from=0,to=null}={}){
  assertThat(Number.isFinite(from)&&from>=0&&(to===null||Number.isFinite(to)&&to>from),'Invalid window');
  assertThat(cycles==='all'||(Number.isSafeInteger(cycles)&&cycles>=1&&cycles<=50000),'Cycle count');
  assertThat(Number.isInteger(offset)&&offset>=0&&offset<=50000,'Bad offset');
  const subset=series.filter(p=>p.time>=from&&(to===null||p.time<=to));
  const events=crossings(subset,dir);
  const available=Math.max(0,events.length-1-offset);
  const n=cycles==='all'?available:cycles;
  const valid=n>0&&available>=n;
  const head=events[offset]||null,foot=valid?events[offset+n]:null;
  const elapsed=valid?foot.time-head.time:null;
  const period=valid?elapsed/n:null;
  const assumed=valid?(foot.frame-head.frame)/30/n:null;
  const gaps=subset.slice(1).map((p,i)=>p.time-subset[i].time);
  const intervals=events.slice(1).map((p,i)=>p.time-events[i].time);
  const monotone=intervals.every(t=>t>0);
  const warnings=[];
  if(!valid)warnings.push(events.length?'short':'no-crossing');
  if(valid){
    const range=intervals.slice(offset,offset+n);
    const sorted=[...range].sort((a,b)=>a-b),mid=sorted[Math.floor(sorted.length/2)];
    if(!monotone||range.some(v=>v<mid*0.75||v>mid*1.25))warnings.push('uneven');
    if(gaps.some((v,i)=>v>mid/4&&subset[i].time<foot.time&&subset[i+1].time>head.time))warnings.push('gap');
  }
  return {subset,events,head,foot,available,n,valid,elapsed,period,assumed,warnings,
    eligible:valid&&!warnings.length,intervals,gaps};
}
const round=v=>v===null?null:Number(v.toFixed(9));
export async function traceReceipt(name,text,options,attribution='private'){
  const data=parseExport(text);
  const r=observe(data,options);
  return {schema:'before-the-fit/trace-1',name,credit:attribution==='archive'?credit+' · '+DOI:'local input',
    decodedTextSha256:await sha(text),options,rows:r.subset.length,risesOrFalls:r.events.length,
    review:r.warnings,cycles:r.valid?r.n:null,elapsed:round(r.elapsed),period:round(r.period),
    start:r.head?.left??null,end:r.foot?.left??null,
    evidence:r.events.map(({left,right,t0,t1,a0,a1,time})=>[left,right,t0,t1,a0,a1,round(time)])};
}
export async function verifyTrace(record,name,text,source){
  assertThat(record&&record.schema==='before-the-fit/trace-1');
  const calc=await traceReceipt(name,text,record.options,source);
  assertThat(canonical(record)===canonical(calc),'File, reading, units, time window or source rows changed.');
  return calc;
}
