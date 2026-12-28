// Frozen exercise on crossing labels, separate from decisions in the notebook.
export const labels=['match','mismatch','ask'];
export const keys=['start','stride','stop','written'];
export function compute({start,stride,stop,written}){
  if(![0,1].includes(start)||![1,2].includes(stride)||!Number.isInteger(stop)||stop<=start||stop>999)return {cycles:null,label:'ask'};
  const cycles=(stop-start)/stride;
  return {cycles,label:!Number.isInteger(written)||written<1||written>999?'ask':cycles===written?'match':'mismatch'};
}
const toNumber=raw=>{
  const s=raw.normalize('NFKC').replaceAll('两','二').replaceAll('〇','零');
  if(/^\d{1,3}$/.test(s))return Number(s);
  const digits='零一二三四五六七八九';
  if(s.length===1&&digits.includes(s))return digits.indexOf(s);
  const m=/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/.exec(s);
  return m?(m[1]?digits.indexOf(m[1]):1)*10+(m[2]?digits.indexOf(m[2]):0):null;
};
export function mentions(t) {
  return [...t.matchAll(/[0-9０-９]+|[零〇一二两三四五六七八九十百]+/gu)].map(m=>({
    value:toNumber(m[0]),word:m[0],index:m.index,end:m.index+m[0].length})).filter(m=>m.value!==null);
}
const doubtful=/忘了|记不清|不知道|不确定|弄不清|不记得|没记住|待核|有争议|没写|没填|没说|不详|说不清|不一致|看不清|搞不清|对不上|记不住|没法确认|[？?]/u;
const initial=/起|开始|开表|按表|按下|第[一1]下|第[一1]次|最初|开头|首|从[01一零]|头一|算不算|开秒表|启动|发令|按秒表|出发|计时|一上来/u;
const oneWay=/同向|同方|同一方|单向|一个方向|一边|同侧|同一侧|一个方向|左[往至到]右|右[往至到]左|向[左右]|[左右]行|往[左右]|[左右]去|[左右]移|从[左右]|原方向|最初的方向|单边|整[周圈]|每[个次]?(?:往返|来回)/u;
const twoWays=/双向|两[个]?(?:方向|边|头|侧|向)|正反|来去|来回都|往返都|每(?:回|逢|次|过|穿)|[左去][、和与往]?[右回]|不[分管论].{0,4}(?:向|左右|哪|边)|逢.{0,4}(?:线|中)|[过穿]线就|半[周圈]|一过|经过.{0,5}就|两个方/u;
const guessInitial=t=>{
  if(!initial.test(t))return null;
  if(/不(?:计|算|喊|报|记|数)|没(?:计|算|报|喊|记|数)|不作数|算作零|[零0]/u.test(t.replace(/[1-9]\d+/g,'')))return 0;
  if(/[1一]|算上|也算|算进|就计|也计/u.test(t))return 1;
  return null;
};
export function byRules(note){
  const clauses=note.split(/[，。！？、,;；]/u);
  const starts=clauses.map(guessInitial).filter(v=>v!==null);
  const start=new Set(starts).size===1?starts[0]:null;
  const stride=twoWays.test(note)?2:oneWay.test(note)?1:null;
  const list=mentions(note).filter(m=>m.value>=2);
  const infer=pattern=>{
    const found=clauses.filter(c=>pattern.test(c)).flatMap(c=>mentions(c).filter(m=>m.value>=2).map(m=>m.value));
    return new Set(found).size===1?found[0]:null;
  };
  const stop=infer(/停|结束|末|收表|终|最后|按掉|掐表|截止|闭表|报到|数到|喊到|关表/u);
  const written=infer(/填|写|登记|表格|记了|记录|记成|记作|计做|周期数|交上|[nN]|报表/u);
  const fields={start,stride,stop,written};
  return {fields,label:doubtful.test(note)||list.length<2?'ask':compute(fields).label};
}
function parse(row,names){
  if(row?.finish!=='stop')return null;
  let obj;try{obj=JSON.parse(row.raw)}catch{return null}
  if(!obj||Object.keys(obj).length!==names.length||names.some(k=>typeof obj[k]!=='string')||!labels.includes(obj.judgment))return null;
  return obj;
}
export function decide(note,reading,slot){
  const d=parse(reading,['judgment','quote']),q=parse(slot,[...keys,'judgment']);
  const directCopy=!!(d&&d.quote.trim()&&note.includes(d.quote));
  const fields=Object.fromEntries(keys.map(k=>[k,q&&/^\d{1,3}$/.test(q[k])?Number(q[k]):null]));
  const {cycles,label}=compute(fields),words=mentions(note),issues=[];
  const {stop,written}=fields;
  const pairs=words.filter(m=>m.value===stop).flatMap(a=>words.filter(b=>b.value===written&&b.index!==a.index).map(b=>[a,b]));
  if(!q)issues.push('invalid');
  if(label==='ask')issues.push('incomplete');
  if(!pairs.length)issues.push('two numbers');
  if(!initial.test(note))issues.push('start');
  if(!oneWay.test(note)&&!twoWays.test(note))issues.push('direction');
  if(doubtful.test(note))issues.push('ambiguous');
  return {directCopy,fields,cycles,issues,
    labels:{rules:byRules(note).label,direct:d?.judgment||'ask',model:q?.judgment||'ask',
      arithmetic:label,screened:issues.length?'ask':label}};
}
