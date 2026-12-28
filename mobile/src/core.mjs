export const DEFAULT_MODEL='openrouter/free';
export function isFreeModel(model){return model==='openrouter/free'||(typeof model==='string'&&model.endsWith(':free'));}
export function validLink(value){try {return ['https:','http:'].includes(new URL(value).protocol);} catch{return false;}}
export function parseLocalDate(value){const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value.trim());if(!m)return null;const [y,mo,d,h,mi]=m.slice(1).map(Number);const date=new Date(y,mo-1,d,h,mi);return date.getFullYear()===y&&date.getMonth()===mo-1&&date.getDate()===d&&date.getHours()===h&&date.getMinutes()===mi?date:null;}
export function upcoming(tasks,now=Date.now()){return tasks.filter(t=>!t.done&&t.due&&new Date(t.due).getTime()>=now).sort((a,b)=>new Date(a.due)-new Date(b.due));}
export function normalizeArticle(a){if(!a||!a.title||!validLink(a.url))return null;return {id:String(a.id||a.url),title:String(a.title),summary:String(a.summary||''),source:String(a.source||'Source'),category:String(a.category||'General'),url:a.url,image:validLink(a.image)?a.image:null,published:String(a.published||''),summaryType:String(a.summaryType||a.summary_type||'Source excerpt')};}
export function mergeFeed(oldItems,newItems){const map=new Map();[...oldItems,...newItems].forEach(a=>{const item=normalizeArticle(a);if(item)map.set(item.url,item);});return [...map.values()].sort((a,b)=>(Date.parse(b.published)||0)-(Date.parse(a.published)||0));}
export function firestoreValue(value){if(value?.stringValue!==undefined)return value.stringValue;if(value?.booleanValue!==undefined)return value.booleanValue;if(value?.timestampValue!==undefined)return value.timestampValue;return null;}

export function parseTaskDraft(raw){
  if(typeof raw!=='string')throw Error('Expected a text response.');
  let data;try{data=JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));}catch{throw Error('AI could not produce a task draft. Enter the details manually.');}
  if(!data||typeof data.title!=='string'||!data.title.trim()||data.title.length>160||!(data.due===null||typeof data.due==='string'))throw Error('Incomplete task draft.');
  if(data.due!==null&&!parseLocalDate(data.due))throw Error('AI returned an invalid date.');
  return {title:data.title.trim(),due:data.due||''};
}
