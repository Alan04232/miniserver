// Allowlist the fields written to ordinary app storage, including during upgrades.
export function workspace({tasks=[], messages=[], model, feed=[], cacheId=null}){
  return {tasks,messages,model,feed:cacheId?feed:[],cacheId};
}
export async function restore(local,vault){
  const data=JSON.parse(await local.getItem('helix.v1')||'{}')||{};
  const key=await vault.getItemAsync('openrouter')||'';
  const session=JSON.parse(await vault.getItemAsync('firebase.session')||'null');
  const ownsFeed=session && (session.cacheId ? session.cacheId===data.cacheId :
    data.feedOwner===session.project+':'+session.uid);
  if(session&&!session.cacheId){
    session.cacheId=String(Date.now());
    await vault.setItemAsync('firebase.session',JSON.stringify(session));
  }
  const clean=workspace({...data,feed:ownsFeed?data.feed:[],cacheId:session?.cacheId});
  await local.setItem('helix.v1',JSON.stringify(clean));
  return {clean,key,session};
}
