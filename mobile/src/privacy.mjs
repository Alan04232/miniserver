// Allowlist the fields written to ordinary app storage, including during upgrades.
export function workspace({tasks=[], messages=[], model, feed=[], cacheId=null}){
  return {tasks,messages,model,feed:cacheId?feed:[],cacheId};
}
export async function restore(local,vault){
  const data=JSON.parse(await local.getItem('helix.v1')||'{}')||{};
  const key=await vault.getItemAsync('openrouter')||'';
  const session=JSON.parse(await vault.getItemAsync('supabase.session')||'null');
  const ownsFeed=session?.uid && session.cacheId==='supabase:'+session.uid && session.cacheId===data.cacheId;
  const clean=workspace({...data,feed:ownsFeed?data.feed:[],cacheId:session?.cacheId});
  await local.setItem('helix.v1',JSON.stringify(clean));
  return {clean,key,session};
}
