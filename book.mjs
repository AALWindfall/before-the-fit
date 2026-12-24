// Populate the exported layout with this run. All observation text is literal inline text.
// The layout stores OOXML styles, column widths, validations and package relationships only.
import fs from 'node:fs';
import {strFromU8,zipSync,unzipSync} from 'fflate';
import {sheetData,letters} from './plan.mjs';
const layout=JSON.parse(fs.readFileSync(new URL('layout.json',import.meta.url),'utf8'));
import {partsOf,cell} from './pack.mjs';
export function encodeBook(data,inject=''){
 return zipSync(partsOf(layout,data,inject),{level:6,mtime:new Date(2020,0,1)});
}
// Scoped round-trip check for the writer above. For third-party decoding see verify.py.
export function checkBook(file,data){
 const contents=unzipSync(fs.readFileSync(file));
 const {plan,trials}=sheetData(data);
 for(const [i,rows] of [[2,trials],[1,plan]]){
  const xml=strFromU8(contents['xl/worksheets/sheet'+i+'.xml']);
  const disk=Array.from(xml.matchAll(/<row\b[^>]*? r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g));
  if(disk.length!==rows.length)throw Error((i===2?'Trials':'Plan')+' row count '+disk.length+' / '+rows.length+' including headings');
  for(const [j,row] of rows.entries()){
   const [,number,content]=disk[j];
   if(Number(number)!==j+1)throw Error('Out of order at row '+(j+1));
   const cells=Array.from(content.matchAll(/<c r="([A-Z]+\d+)" s="(\d+)"(?:\/>|[^>]*>[\s\S]*?<\/c>)/g));
   if(cells.length!==(i===2?13:8))throw Error('Unexpected cell count at '+number);
   for(const [c,[element,ref,style]] of cells.entries()){
    const address=letters[c]+number;
    if(ref!==address||element!==cell(row[c],address,style))throw Error('Content mismatch at sheet '+i+' '+address);
   }
  }
 }
 return {preserved:data.rows.length,ids:data.rows.map(r=>r.id),numericBlanks:data.rows.reduce((s,r)=>s+[r.length,r.cycles,r.seconds].filter(v=>v==='').length,0)};
}

