// Derive timing windows from the public SimuFísica "quarto / esfera" exports.
// Return observations, never decisions. Source files remain unmodified.
import {groupFiles,observe,parseExport,DOI,credit} from '../trace.mjs';
import {assertThat} from '../review.mjs';
import {header} from '../bench.mjs';

const source='M. P. Moreno de Souza (2025) CC BY 4.0 doi:10.5281/zenodo.15569631';
const fileName=/^dados-quarto-esfera-(\d+)(?:\.(\d))?(?:_v([12]))?cm\.(txt|csv)$/;
const metadata=name=>{
 const parts=name.match(fileName);
 assertThat(parts,'Unexpected measurement filename');
 return {mm:Number(parts[1])*10+Number(parts[2]||0),version:Number(parts[3]||0)};
};
export function sampleWindows(raw,cycles=10){
 assertThat(cycles===10||cycles===20,'Choose ten or twenty whole periods.');
 const files=Object.keys(raw).filter(name=>name.startsWith('dados-quarto-esfera-')).sort();
 assertThat(files.length===13,'Expected the 13 public exports.');
 const series=Object.fromEntries(files.map(name=>[name,parseExport(raw[name])]));
 const groups=groupFiles(series).map(names=>{
  const text=names.filter(f=>f.endsWith('.txt'));
  assertThat(text.length===1,'Unexpected duplicate or missing TXT.');
  const file=text[0],{mm,version}=metadata(file);
  assertThat(names.every(f=>metadata(f).mm===mm),'Conflicting lengths.');
  return {file,mm,version,names};
 }).sort((a,b)=>a.mm-b.mm||a.version-b.version);
 assertThat(groups.length===12&&new Set(groups.map(g=>g.mm)).size===11);
 const rows=groups.map(({file,mm,names},i)=>{
  const id='C'+String(i+1).padStart(2,'0');
  const r=observe(series[file],{cycles,dir:1,offset:0,from:0,to:null});
  const {head,foot,eligible,events,warnings}=r;
  const peak=eligible?Math.max(...series[file].slice(head.left-3,foot.right-2).map(p=>Math.abs(p.angle))):null;
  const crossings=events.length;
  // Pin assumptions of the *archive* demonstration. Never extend them to private traces.
  assertThat(eligible?peak>5:(cycles===20&&mm===373&&crossings===19&&warnings.join()==='short'));
  const span=p=>'L'+p.left+'-'+p.right;
  const detail=eligible?
   `Derived timing | ${file} | rising #1 ${span(head)} to #${cycles+1} ${span(foot)} | peak ${peak.toFixed(4)} deg >5`:
   `Timing withheld | ${file} | requested ${cycles} cycles | ${crossings} rises = ${r.available} intervals`;
  const note=detail+' | nominal mm | '+source;
  assertThat(note.length<=240&&!/[,"\r\n]/.test(note));
  return {id,file,names,mm,samples:series[file].length,crossings,available:r.available,head,foot,peak,
    cycles:eligible?String(cycles):'',seconds:eligible?r.elapsed.toFixed(9):'',note};
 });
 const lines=rows.map(r=>[r.id,r.mm,r.cycles,r.seconds,r.note].join(','));
 const csv='\uFEFF'+[header,...lines].join('\r\n')+'\r\n';
 return {schema:'before-the-fit/camera-windows-1',cycles,credit:credit+' · '+DOI,rows,csv};
}
