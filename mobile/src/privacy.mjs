// Allowlist the fields written to the encrypted workspace, including during upgrades.
export function workspace({tasks=[], messages=[], model, feed=[], cacheId=null}){
  return {tasks,messages,model,feed:cacheId?feed:[],cacheId};
}
export async function restore(local,vault,store){
  // Once the encrypted workspace exists it is authoritative, even if cleanup was interrupted.
  const sealed=await store.read();
  const legacy=sealed===null?await local.getItem('helix.v1'):null;
  const data=JSON.parse(sealed??legacy??'{}');
  if(!data||typeof data!=='object'||Array.isArray(data)||
     ['tasks','feed','messages'].some(k=>data[k]!=null&&!Array.isArray(data[k])))
    throw Error('Invalid workspace.');
  const key=await vault.getItemAsync('openrouter')||'';
  const session=JSON.parse(await vault.getItemAsync('supabase.session')||'null');
  const ownsFeed=session?.uid && session.cacheId==='supabase:'+session.uid && session.cacheId===data.cacheId;
  const clean=workspace({...data,feed:ownsFeed?data.feed:[],cacheId:session?.cacheId});
  if(sealed===null){
    const snapshot=JSON.stringify(clean);
    await store.write(snapshot);
    if(await store.read()!==snapshot)throw Error('Could not verify encrypted workspace.');
  }
  await local.removeItem('helix.v1');
  return {clean,key,session};
}
