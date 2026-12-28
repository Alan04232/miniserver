const REPO='Alan04232/miniserver';
const ROOT='https://github.com/'+REPO+'/releases';
export const LATEST_RELEASE_API='https://api.github.com/repos/'+REPO+'/releases/latest';
function parts(version){
  if(typeof version!=='string'||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid version.');
  const values=version.split('.').map(Number);
  if(values.some(x=>!Number.isSafeInteger(x))||values.join('.')!==version)throw Error('Invalid version.');
  return values;
}
export function compareVersions(a,b){
  const x=parts(a),y=parts(b);
  for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i]?1:-1;
  return 0;
}
export function parseRelease(data){
  if(!data||data.draft!==false||data.prerelease!==false||typeof data.tag_name!=='string'||!data.tag_name.startsWith('v'))throw Error('Invalid stable release metadata.');
  const version=data.tag_name.slice(1);parts(version);
  const url=ROOT+'/tag/'+data.tag_name;
  const assetUrl=ROOT+'/download/'+data.tag_name+'/HELIX-arm64.apk';
  if(data.html_url!==url||!Array.isArray(data.assets)||!data.assets.some(a=>a?.name==='HELIX-arm64.apk'&&a.browser_download_url===assetUrl&&Number.isSafeInteger(a.size)&&a.size>0&&a.state==='uploaded'))throw Error('Official APK is missing from the release.');
  return {version,url};
}
