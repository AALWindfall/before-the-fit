// Reuse the notebook's numeric and CSV validators. No external requests at run time.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as esbuild from 'esbuild';
import {positive} from '../../audit.mjs';

const [out,...extra]=process.argv.slice(2);
if(!out||extra.length)throw Error('Use node field/tooling/build-partner.mjs NEW.html');
const dir=fileURLToPath(new URL('../relay/',import.meta.url));
const read=f=>fs.readFileSync(path.resolve(dir,f),'utf8');
const result=await esbuild.build({
 entryPoints:[path.join(dir,'partner.mjs')],bundle:true,platform:'browser',target:'es2021',format:'iife',minify:true,charset:'utf8',write:false,
 plugins:[{name:'shared-checks',setup(build){
  build.onLoad({filter:/[\\/]audit\.mjs$/},()=>({contents:'export '+positive.toString()+'\nexport function fit(){throw Error("Not in this view")}',loader:'js'}));
  build.onLoad({filter:/[\\/]records\.mjs$/},args=>{
   const src=fs.readFileSync(args.path,'utf8'),a=src.indexOf('const header='),b=src.indexOf('export const payloadHash');
   if(a<0||b<=a)throw Error('Check the CSV loader');
   return {contents:src.slice(a,b),loader:'js'};
  });
 }}]
});
const script=result.outputFiles[0].text.replaceAll(/<\/script/gi,'<\\/script');
const css=read('partner.css').replace('URL(manrope.woff2)','url("data:font/woff2;base64,'+fs.readFileSync(path.resolve(dir,'../ui/type/manrope.woff2')).toString('base64')+'")');
const html='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#f7f6f2">'+
 '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; img-src data:; connect-src \'none\'; base-uri \'none\'; form-action \'none\'">'+
 '<title>Before the Fit · 补测单</title><link rel="icon" href="data:,"><style>'+css+'</style></head>'+
 '<body><div id="app">Before the Fit</div><noscript>Please enable JavaScript.</noscript><script>'+script+
 '</script><template id="credits">'+read('../ui/type/manrope-license.txt').replace(/[ \t]+$/gm,'').replaceAll('<','&lt;')+'</template></body></html>\n';
fs.writeFileSync(out,html,{flag:'wx'});
console.log('Built',path.basename(out),Buffer.byteLength(html),'bytes');
