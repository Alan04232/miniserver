import appConfig from "../app.json";
import {updateFiles,LATEST_RELEASE_API,parseRelease,presetFromNotes} from './updates.mjs';
import {NativeModules} from 'react-native';
import {isFreeModel,parseTaskDraft} from './core.mjs';
export async function json(url,options={}){
  const transport=NativeModules.HelixNetwork;
  if(!transport)throw Error('Native secure transport is unavailable. Install the HELIX Android APK, not Expo Go.');
  const headers=options.headers||{};
  const result=await transport.request(url,options.method||'GET',headers['Content-Type']||'',headers.Authorization||'',options.body||'');
  if(result.status<200||result.status>=300){const error=Error(({400:'Invalid request or credentials.',401:'Authentication failed.',403:'Access denied. Verify permissions.',429:'Rate limit reached. Try later.'})[result.status]||'Service request failed ('+result.status+').');error.status=result.status;throw error;}
  try{return JSON.parse(result.body);}catch{throw Error('Invalid service response.');}
}
export async function loadApprovedImage(url){const transport=NativeModules.HelixNetwork;if(!transport)throw Error('Install the Android APK for secure image loading.');return transport.image(url);}

export async function listFreeModels(){const d=await json('https://openrouter.ai/api/v1/models');return ['openrouter/free',...(Array.isArray(d.data)?d.data:[]).filter(x=>typeof x?.id==='string'&&x.id.endsWith(':free')).map(x=>x.id)].filter((x,i,a)=>a.indexOf(x)===i);}
export async function chat(key,model,messages){if(!key)throw Error('Add an OpenRouter key in Settings first.');if(!isFreeModel(model))throw Error('Only free model variants are enabled.');const d=await json('https://openrouter.ai/api/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model,messages,max_tokens:1200})});const reply=d.choices?.[0]?.message?.content;return typeof reply==='string'?reply.slice(0,16000):'No text returned.';}
export async function draftTask(key,model,instruction,now=new Date()){
  const localNow=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  const answer=await chat(key,model,[{role:'system',content:'Convert the user request into a draft task. Return only JSON with title (string, <=160 chars) and due (local YYYY-MM-DD HH:mm string or null). Current local time: '+localNow+'. Time zone: '+Intl.DateTimeFormat().resolvedOptions().timeZone+'. Resolve relative dates from that time. If a precise time is missing or unclear, use null; never invent one. The user will review the draft before it is saved.'},{role:'user',content:instruction}]);
  return parseTaskDraft(answer);
}

export async function fetchLatestRelease(){try{const data=await json(LATEST_RELEASE_API);return {...parseRelease(data),...updateFiles(data,appConfig.expo.version),preset:presetFromNotes(data.body)};}catch(e){if(e.status===404)return null;throw e;}}
