export async function connectNews({project,apiKey,email,password},signIn,fetchNews){
  project=project.trim();
  apiKey=apiKey.trim();
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)||!apiKey)
    throw Error('Check the Firebase project ID and web API key.');
  const {localId:uid,refreshToken:refresh,idToken}=await signIn(apiKey,email.trim(),password);
  if(![uid,refresh,idToken].every(v=>typeof v==='string'&&v.length))
    throw Error('Incomplete Firebase sign-in response.');
  let articles;
  try{articles=await fetchNews(project,idToken,uid);}
  catch(error){
    if(error.status===403||error.status===404)throw Error('Signed in, but the news feed is inaccessible. Check the project ID, default Firestore database and private rules.');
    throw error;
  }
  return {connection:{uid,refresh,project,apiKey,cacheId:String(Date.now())},articles};
}

export function newsDefaults(project='',apiKey=''){
  project=project.trim();
  apiKey=apiKey.trim();
  if(!project&&!apiKey)return null;
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)||!/^AIza[\w-]{35}$/.test(apiKey))
    throw Error('Set both Firebase client values or leave both empty.');
  return {project,apiKey};
}
