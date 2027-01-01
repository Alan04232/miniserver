export const DEFAULT_MODEL='openrouter/free';
export function isFreeModel(model){return model==='openrouter/free'||(typeof model==='string'&&model.endsWith(':free'));}
export function linkHost(value){
  if(typeof value!=='string'||value.length>4096||/[\u0000-\u0020\u007f\\]/.test(value))return null;
  const match=/^https:\/\/([a-z0-9.-]+)(?:[/?#]|$)/i.exec(value);
  if(!match)return null;const host=match[1].toLowerCase();
  if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)||/\.(?:local|localhost|internal|lan|home|test|invalid|example|onion)$/.test(host))return null;
  return host;
}
export function validLink(value){return linkHost(value)!==null;}
export function approvedImage(value){const host=linkHost(value);return !!host&&['nasa.gov','github.blog','blog.github.com','arxiv.org','githubusercontent.com'].some(d=>host===d||host.endsWith('.'+d));}

export function parseLocalDate(value){const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value.trim());if(!m)return null;const [y,mo,d,h,mi]=m.slice(1).map(Number);const date=new Date(y,mo-1,d,h,mi);return date.getFullYear()===y&&date.getMonth()===mo-1&&date.getDate()===d&&date.getHours()===h&&date.getMinutes()===mi?date:null;}
export function upcoming(tasks,now=Date.now()){return tasks.filter(t=>!t.done&&t.due&&new Date(t.due).getTime()>=now).sort((a,b)=>new Date(a.due)-new Date(b.due));}
export function normalizeArticle(a){if(!a||!a.title||!validLink(a.url))return null;return {id:String(a.id||a.url).slice(0,4096),title:String(a.title).slice(0,300),summary:String(a.summary||'').slice(0,1000),source:String(a.source||'Source').slice(0,100),category:String(a.category||'General').slice(0,80),url:a.url,image:approvedImage(a.image)?a.image:null,published:String(a.published||'').slice(0,80),summaryType:String(a.summaryType||a.summary_type||'Source excerpt').slice(0,100)};}
export function mergeFeed(oldItems,newItems){const map=new Map();[...oldItems,...newItems].forEach(a=>{const item=normalizeArticle(a);if(item)map.set(item.url,item);});return [...map.values()].sort((a,b)=>(Date.parse(b.published)||0)-(Date.parse(a.published)||0)).slice(0,500);}
export function firestoreValue(value){if(value?.stringValue!==undefined)return value.stringValue;if(value?.booleanValue!==undefined)return value.booleanValue;if(value?.timestampValue!==undefined)return value.timestampValue;return null;}

export function parseTaskDraft(raw){
  if(typeof raw!=='string')throw Error('Expected a text response.');
  let data;try{data=JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));}catch{throw Error('AI could not produce a task draft. Enter the details manually.');}
  if(!data||typeof data.title!=='string'||!data.title.trim()||data.title.length>160||!(data.due===null||typeof data.due==='string'))throw Error('Incomplete task draft.');
  if(data.due!==null&&!parseLocalDate(data.due))throw Error('AI returned an invalid date.');
  return {title:data.title.trim(),due:data.due||''};
}

export function focusTask(tasks,now){
 const open=tasks.filter(t=>!t.done);
 const dated=open.filter(t=>t.due&&Number.isFinite(Date.parse(t.due))).sort((a,b)=>Date.parse(a.due)-Date.parse(b.due));
 const task=dated[0]||open[0];
 return {task,label:!task?'TODAY':!dated.length?'PENDING':Date.parse(task.due)<now?'OVERDUE':'UP NEXT'};
}
