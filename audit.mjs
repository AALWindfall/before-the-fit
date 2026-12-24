import path from 'node:path';
import {base,pin,checkpoint} from './spark.mjs';
import {readNotes,readText,digest,checkChain} from './records.mjs';
const keywords=/蹭|碰|撞|按|晚|停|漏|误|重做|不一致|不清楚|推|挪|扶|多摆|好像|是否|问号|纸条|说|差点|待/u;
const states=['clear','incident','uncertain'];
export function positive(s){
 if(!/^\d+(?:\.\d+)?$/.test(s))return null;
 const n=Number(s);
 if(!Number.isFinite(n)||n<=0)return null;
 if(s.replace('.','').replace(/^0+/,'').replace(/0+$/,'').length>15)throw Error('More than 15 significant digits. Refusing to round a measurement.');
 return n;
}
export function assess(s,r){
 let o=null;
 try{o=JSON.parse(r.raw)}catch{}
 const shape=Boolean(r.finish==='stop'&&o&&Object.keys(o).length===2&&states.includes(o.state)&&typeof o.quote==='string');
 const quote=shape?o.quote:'',copy=Boolean(quote.trim()&&s.note.includes(quote));
 const state=shape?o.state:'invalid';
 const mm=positive(s.length),n=positive(s.cycles),sec=positive(s.seconds);
 const block=[!mm&&'length',(!n||!Number.isSafeInteger(n))&&'cycles',!sec&&'time'].filter(Boolean).join(', ');
 const t2=block?null:(sec/n)**2;
 const reason=block?'check '+block:!shape?'invalid output':!copy?'check quote':state;
 return {...s,mm,n,sec,block,t2,shape,quote,copy,state,reason,propose:reason==='clear',keyword:keywords.test(s.note),response:r};
}
// Reused verbatim in the offline browser. No key or label enters the fit.
export function fit(rows,accept){
 const bins=new Map();
 for(const r of rows){
  if(r.mm==null)continue;
  if(!bins.has(r.mm))bins.set(r.mm,{mm:r.mm,n:0,sum:0,total:0});
  const b=bins.get(r.mm);
  b.total++;
  if(r.block||!accept(r))continue;
  b.sum+=r.t2;b.n++;
 }
 const groups=Array.from(bins.values()).sort((a,b)=>a.mm-b.mm).map(({mm,sum,n,total})=>({mm,n,total,x:mm/1000,y:n?sum/n:null}));
 const points=groups.filter(b=>b.n>0),k=points.length,count=points.reduce((s,b)=>s+b.n,0);
 const result={count,groups,k,slope:null,intercept:null,g:null};
 if(k<3)return result;
 const avg=f=>points.reduce((s,p)=>s+f(p),0)/k;
 const x0=avg(p=>p.x),y0=avg(p=>p.y);
 const m=avg(p=>(p.x-x0)*(p.y-y0))/avg(p=>(p.x-x0)**2);
 if(!Number.isFinite(m))return result;
 return {...result,slope:m,intercept:y0-m*x0,g:m>0?4*Math.PI*Math.PI/m:null};
}
export function score(rows,key){
 if(!key)return null;
 if(Object.keys(key).length!==rows.length||rows.some(r=>!states.includes(key[r.id])))throw Error('Bad answer key');
 const ids=f=>rows.filter(f).map(r=>r.id);
 const shouldHold=r=>Boolean(r.block||key[r.id]!=='clear');
 const compare=hold=>({held:ids(hold).length,falsePass:ids(r=>shouldHold(r)&&!hold(r)),falseHold:ids(r=>!shouldHold(r)&&hold(r))});
 return {
  exact:rows.filter(r=>r.state===key[r.id]).length,
  misses:rows.filter(r=>r.state!==key[r.id]).map(r=>({id:r.id,predicted:r.state,key:key[r.id]})),
  needsReview:ids(shouldHold).length,
  numeric:compare(r=>!!r.block),
  keyword:compare(r=>r.block||r.keyword),
  spark:compare(r=>!r.propose)
 };
}
export function audit(dir=base){
 const file=name=>path.join(dir,name),json=name=>JSON.parse(readText(file(name)));
 const lock=json('lock.json'),run=json('run.json');
 if(!['teaching-v1','custom'].includes(lock.cohort))throw Error('Unknown cohort');
 const demo=lock.cohort==='teaching-v1';
 for(const name of ['trials.csv','spark.mjs','records.mjs','capture.mjs',...demo?['key.json','PROTOCOL.md']:[]]){
  if(lock.locked[name]!==digest(name==='trials.csv'?file(name):path.join(base,name)))throw Error('Lock mismatch for '+name);
 }
 if(run.env.harness!==pin||run.env.weights.sha256!==checkpoint.sha256||run.env.weights.revision!==checkpoint.revision)throw Error('Unexpected build / model');
 const source=readNotes(readText(file('trials.csv')));
 checkChain(source,run);
 const rows=source.map((s,i)=>assess(s,run.rows[i]));
 const all=fit(rows,()=>true),proposed=fit(rows,r=>r.propose);
 const times=run.rows.map(r=>r.ms).sort((a,b)=>a-b),k=rows.length;
 const timing={startup:run.env.startedMs,first:run.rows[0].ms,median:+((times[Math.floor((k-1)/2)]+times[Math.floor(k/2)])/2).toFixed(2),sum:+times.reduce((a,b)=>a+b,0).toFixed(1)};
 // The key first becomes available for scoring, after the working set is built.
 const key=demo?JSON.parse(readText(path.join(base,'key.json'))):null;
 const stats={n:k,shape:rows.filter(r=>r.shape).length,copied:rows.filter(r=>r.copy).length,blocked:rows.filter(r=>r.block).map(r=>r.id),timing,score:score(rows,key)};
 return {rows,lock,env:run.env,acquired:run.acquired,released:run.released,key,stats,all,proposed,demo};
}

