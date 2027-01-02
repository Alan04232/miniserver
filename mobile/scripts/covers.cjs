// Small local editorial illustrations. No new network requests at runtime.
const {PNG}=require('pngjs'),fs=require('node:fs');
const W=720,H=272,pi=Math.PI;
for(const [name,ink,light] of [
 ['orbit',[62,96,231],[96,237,255]],['signal',[117,63,216],[101,235,252]],
 ['chip',[13,115,135],[105,255,197]],['code',[75,86,210],[188,155,255]],
 ['robot',[180,70,96],[255,195,98]]]){
 const img=new PNG({width:W,height:H});
 let seed=11452;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function dot(x,y,color,a){
  x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=W||y>=H)return;
  const i=(y*W+x)*4;
  color.forEach((c,k)=>img.data[i+k]=Math.min(255,img.data[i+k]+a*c));
  img.data[i+3]=255;
 }
 function glow(x,y,r,c,a){
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)dot(x+i,y+j,c,a*Math.exp(-5*(i*i+j*j)/(r*r)));
 }
 function line(x,y,u,v,c,a){
  const d=Math.ceil(Math.hypot(u-x,v-y));
  for(let j=0;j<=d;j++)dot(x+(u-x)*j/d,y+(v-y)*j/d,c,a);
 }
 for(let x=0;x<W;x++)for(let y=0;y<H;y++){
  dot(x,y,[6,14,35],1);dot(x,y,ink,.52*Math.exp(-(((x-472)/244)**2+((y-86)/165)**2)));
  if(x%28===0&&y%28===0)dot(x,y,light,.4);
 }
 if(name==='orbit'){
  for(let i=0;i<640;i++)glow(rand()*W,rand()*H,rand()>.94?3:1,light,rand()*.86);
  for(let x=0;x<W;x++)for(let y=0;y<H;y++){
   const d=Math.hypot(x-462,y-548)-514;
   if(d>0){dot(x,y,ink,.7*Math.exp(-d/38));dot(x,y,light,Math.exp(-d/9));}
   else{
    let i=4*(W*y+x);
    img.data[i]=4;img.data[i+1]=10;img.data[i+2]=28;
    const cloud=Math.sin(x*.031+y*.18+Math.sin(y*.09)*2)+Math.cos(x*.064-y*.42)+rand();
    dot(x,y,ink,Math.exp(d/71)*(.44+cloud*.14));dot(x,y,light,.8*Math.exp(d/8));
   }
  }
  glow(235,87,76,[134,204,255],.8);glow(235,87,18,[255,246,220],1.4);
 }else if(name==='signal'||name==='code'){
  for(let i=0;i<46;i++)for(let x=0;x<W;x++){
   const y=105+i*2.3+58*Math.sin(x*.012+i*.065)+32*Math.sin(x*.016-i*.081);
   if(name==='signal'||x%12<2)dot(x,y,light,.3+.4*Math.sin(i*.22)**2);
   if(x%17===0&&i%5===0)glow(x,y,5,light,.5);
  }
 }else{
  for(let k=0;k<4;k++)for(let j=-8;j<=8;j++){
   const theta=k*pi/2-.25,cos=Math.cos(theta),sin=Math.sin(theta);
   const point=(x,y)=>[460+x*cos-y*sin,136+y*cos+x*sin];
   const end=117+Math.round(rand()*132);
   line(...point(77,j*8),...point(92,j*8),light,.86);
   line(...point(92,j*8),...point(end,j*15),light,.55);
   glow(...point(end,j*15),5,light,.91);
   for(const size of [49,54,72,76])line(...point(size,-size),...point(size,size),light,.036);
  }
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++)glow(460+i*7+j*1.8,136+j*7-i*1.8,4,light,rand()*.9);
 }
 fs.writeFileSync('glass/'+name+'.png',PNG.sync.write(img));
}

// Static specular highlights over translucent surfaces. The sky remains untouched.
const pane=new PNG({width:420,height:280});
for(let j=0;j<280;j++)for(let i=0;i<420;i++){
 const x=i/419,y=j/279,p=(j*420+i)*4;
 const bloom=(a,b,w,h)=>Math.exp(-(((x-a)/w)**2+((y-b)/h)**2));
 const edge=Math.min(x,1-x,y,1-y);
 const rim=Math.exp(-edge*66)*(.4+.6*Math.cos((x+y)*4)**2);
 const spec=bloom(.08,-.12,.34,.29)+bloom(.91,1.12,.27,.19);
 const ice=bloom(.95,.18,.38,.55),iris=bloom(.18,.96,.48,.45);
 const arc=Math.exp(-(((y-.88+.31*x-.25*x*x)*9)**2))*(1-x);
 // A narrow double reflection follows the lower edge. Keep the center quiet for text.
 const wave=.92-.17*Math.sin(Math.PI*x)+.035*Math.sin(2*Math.PI*x);
 const band=(offset,width)=>Math.exp(-(((y-wave-offset)/width)**2));
 const reflected=(band(0,.028)*.34+band(.047,.009)*.18+band(.014,.095)*.26)*(.42+.58*x);
 const lip=Math.exp(-edge*165)*(.24+.76*Math.cos(x*5.4-y*2.7)**2);
 const shine=Math.min(1,spec*.78+rim*.42+reflected*.56+lip*.55);
 const rgb=[50+90*iris+18*arc,86+80*ice,203+36*iris+26*ice];
 rgb.forEach((v,k)=>pane.data[p+k]=Math.min(255,v+(255-v)*shine));
 pane.data[p+3]=Math.min(255,17+44*ice+47*iris+54*spec+25*arc+89*rim+58*reflected+53*lip);
}
fs.writeFileSync('glass/pane.png',PNG.sync.write(pane));
