// Offline export of a reviewed workbook, stored without compression.
// All internal member names are fixed, ASCII paths from the shipped layout.
function storeZip(parts){
 const bytes=s=>new TextEncoder().encode(s);
 const word=n=>Uint8Array.of(n,n>>>8);
 const dword=n=>Uint8Array.of(n,n>>>8,n>>>16,n>>>24);
 const len=a=>a.reduce((sum,b)=>sum+b.byteLength,0);
 const crc32=a=>{
  let n=0xffffffff;
  for(const b of a){
   n^=b;
   for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);
  }
  return (n^0xffffffff)>>>0;
 };
 const records=[],directory=[];
 for(const [path,data] of Object.entries(parts)){
  const file=bytes(path),start=len(records),n=data.byteLength;
  const common=[word(20),word(0),word(0),word(0),word(0x5021),dword(crc32(data)),dword(n),dword(n),word(file.length),word(0)];
  records.push(dword(0x04034b50),...common,file,data);
  directory.push(dword(0x02014b50),word(20),...common,word(0),word(0),word(0),dword(0),dword(start),file);
 }
 const size=word(Object.keys(parts).length);
 return new Blob([...records,...directory,dword(0x06054b50),word(0),word(0),size,size,dword(len(directory)),dword(len(records)),word(0)],
  {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
