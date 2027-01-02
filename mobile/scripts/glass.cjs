const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {PNG} = require('pngjs');
fs.mkdirSync('glass',{recursive:true});
execFileSync('rustc',['--edition=2021','-O','scripts/glass.rs','-o','glass/render']);
const raw=execFileSync(process.platform==='win32'?'./glass/render.exe':'./glass/render',[],{maxBuffer:32*1024*1024});
let start=0;
for(const [name,width,height] of [['sky',540,1155],['flow',480,100],...Array.from({length:101},(_,n)=>['ring'+n,192,192])]){
  const end=start+width*height*4;
  fs.writeFileSync('glass/'+name+'.png',PNG.sync.write({width,height,data:raw.subarray(start,end)}));
  start=end;
}
if(start!==raw.length)throw Error('Unexpected renderer output');
fs.writeFileSync('glass/rings.js','export default ['+Array.from({length:101},(_,n)=>"require('./ring"+n+".png')").join(',')+'];\n');
require('./covers.cjs');
