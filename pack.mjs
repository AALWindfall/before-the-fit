import {sheetData,letters} from './plan.mjs';
const xmlEscape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const strToU8=s=>new TextEncoder().encode(s);
const literal=s=>xmlEscape(s.replace(/_x([0-9a-f]{4})_/gi,'_x005F_x$1_')
 .replace(/[\u0000-\u0008\u000b-\u001f]/g,c=>'_x'+c.charCodeAt(0).toString(16).padStart(4,'0')+'_'));
export const cell=(v,a,style)=>{
 const head='<c r="'+a+'" s="'+style+'"';
 if(v==null)return head+'/>';
 if(typeof v==='string')return head+' t="inlineStr"><is><t xml:space="preserve">'+literal(v)+'</t></is></c>';
 if(typeof v==='number')return head+' t="n"><v>'+v+'</v></c>';
 return head+' t="'+(typeof v.cache==='number'?'n':'str')+'"><f>'+xmlEscape(v.formula)+'</f><v>'+xmlEscape(v.cache)+'</v></c>';
};
export function partsOf(layout,data,inject=''){
 const {plan,trials,last,end}=sheetData(data);
 const parts=Object.fromEntries(Object.entries(layout.parts).map(([k,v])=>[k,strToU8(v)]));
 for(const [index,s] of layout.sheets.entries()){
  const trial=index===1;
  const rows=trial?trials:plan;
  const styleIndex=r=>trial?(r<5?r-1:4+(r-5)%2):(r<12?r-1:r>end?16+r-end:11+(r-12)%2);
  let after=trial?s.after.replaceAll(/(:[IJH])34/g,(_,col)=>col+last):s.after.replace(':H17',':H'+end);
  let body='';
  for(const [i,row] of rows.entries()){
   const r=i+1;
   if(inject==='headers' && r!==(trial?4:7))continue;
   if(inject==='missing' && trial && r===last)continue;
   const [ht,styles]=s.styles[styleIndex(r)];
   const h=trial&&r>=5?Math.max(ht,Math.ceil(Math.max((row[4]||'').length,(row[11]||'').length)/28)*18,
     Math.ceil(row[0].length/7)*18,Math.ceil(row[12].length/20)*18):ht;
   body+='<row r="'+r+'" ht="'+h+'" customHeight="1">'+styles.map((style,c)=>cell(row[c],letters[c]+r,style)).join('')+'</row>';
  }
  const filter=trial&&inject!=='headers'?'<autoFilter ref="A4:M'+last+'"/>':'';
  parts['xl/worksheets/sheet'+(index+1)+'.xml']=strToU8(s.before+'<sheetData>'+body+'</sheetData>'+filter+after);
 }
 return parts;
}
