// The package is pinned in this directory. Build SVG locally, no QR service.
import qrcode from 'qrcode-generator';
export function qrMarkup(url){
 if(typeof url!=='string'||url.length>540||!/^https:\/\/aalwindfall\.github\.io\/before-the-fit\/partner\.html(?:\?lang=zh)?#p1\.[A-Za-z0-9_-]+$/.test(url))return '';
 const q=qrcode(0,'M');
 q.addData(url,'Byte');
 q.make();
 const n=q.getModuleCount(),box=n+8;
 let path='';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))path+='M'+(j+4)+' '+(i+4)+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="partnerQR" viewBox="0 0 '+box+' '+box+'" shape-rendering="crispEdges"><rect fill="#fff" width="100%" height="100%"/><path fill="#142042" d="'+path+'"/></svg>';
}
