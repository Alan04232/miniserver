import {mergeFeed,normalizeArticle} from './core.mjs';
const base='https://ldgvcemolcadgeztjxbl.supabase.co';
export const dashboard='https://supabase.com/dashboard/project/ldgvcemolcadgeztjxbl/auth/users';
const headers={'Content-Type':'application/json'};
export async function authenticate(request,credentials,previous){
 const grant=previous?'refresh_token':'password';
 const body=previous?{refresh_token:previous.refresh}:{email:credentials.email.trim(),password:credentials.password};
 let data;
 try{
   data=await request(base+'/auth/v1/token?grant_type='+grant,{method:'POST',headers,body:JSON.stringify(body)});
 }catch(err){
   if([400,401,422].includes(err.status))throw Error(previous?'Sign in again under Settings → Supabase → Edit.':'Check your app email and password. Create the user in Supabase Authentication first.');
   throw err;
 }
 const uid=data.user?.id;
 if(!uid||!data.access_token||!data.refresh_token||(previous&&uid!==previous.uid))throw Error('Unable to verify the news account.');
 return {token:data.access_token,session:{uid,refresh:data.refresh_token,cacheId:'supabase:'+uid}};
}
export async function syncNews(request,token,local){
 const call=items=>request(base+'/rest/v1/rpc/sync_helix_news',{method:'POST',headers:{...headers,Authorization:'Bearer '+token},body:JSON.stringify({items})});
 const saved=await call(null);
 if(!Array.isArray(saved))throw Error('Could not read your private news.');
 const combined=mergeFeed(saved,local).slice(0,50);
 if(!local.length)return combined;
 // Limit bytes on the wire even for non-ASCII excerpts. Only news fields leave the phone.
 const items=[];let bytes=0;
 for(const row of combined){
   const article=normalizeArticle(row);
   const size=encodeURIComponent(JSON.stringify(article)).replace(/%../g,'x').length;
   if(bytes+size>178000)continue;
   bytes+=size;items.push(article);
 }
 if(!items.length)return combined;
 return mergeFeed([],await call(items));
}
