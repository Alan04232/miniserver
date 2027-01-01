import {normalizeArticle,linkHost,mergeFeed} from './core.mjs';
export const sources=[
 ['NASA','Space','https://www.nasa.gov/feed/','nasa.gov'],
 ['GitHub Blog','Software','https://blog.github.com/feed/','blog.github.com'],
 ['arXiv AI','AI Research','https://rss.arxiv.org/rss/cs.AI','arxiv.org'],
 ['arXiv Robotics','Robotics','https://rss.arxiv.org/rss/cs.RO','arxiv.org'],
 ['arXiv Hardware','Embedded & FPGA','https://rss.arxiv.org/rss/cs.AR','arxiv.org']
];
function plain(value=''){
 return value.replace(/<[^>]{0,1200}>/g,' ').replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[0-9a-f]{1,6});/gi,(_,k)=>{
   if(k[0]!=='#')return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()];
   const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));
   return n>31&&n<=0x10ffff?String.fromCodePoint(n):' ';
 }).replace(/\s+/g,' ').trim();
}
export function story(row,[source,category,,domain]){
 const url=row.link?.replace(/^http:\/\//,'https://'),host=linkHost(url);
 if(!host||!(host===domain||host.endsWith('.'+domain)))return null;
 const body=row['content:encoded']||row.description||'';
 const image=row.image||body.match(/<img\b[^>]{0,1000}?\bsrc=["']([^"']+)["']/i)?.[1];
 const excerpt=plain(row.description||body).replace(/^arXiv:.*?Abstract:\s*/i,'');
 const time=Date.parse(row.pubDate);
 return normalizeArticle({source,category,url,title:plain(row.title),image:image?.replace(/&amp;/g,'&'),
   published:Number.isFinite(time)?new Date(time).toISOString():'',
   summary:excerpt.length>360?excerpt.slice(0,357).trimEnd()+'…':excerpt});
}
export async function readFeeds(load,progress){
 let results=[],count=0;
 await Promise.all(sources.map(async source=>{
   let rows;
   try{rows=(await load(source[2])).map(r=>story(r,source)).filter(Boolean);}catch{return;}
   if(!rows.length)return;
   count++;
   results=mergeFeed(results,rows);
   progress(results);
 }));
 return {results,count};
}
