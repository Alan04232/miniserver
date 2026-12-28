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

// Display and scheduling preferences only. No scripts, links or actions.
export const defaults={revision:0,minutes:[15,30,60],stories:3};
export function preferences(value){
  if(!value||Object.keys(value).sort().join(',')!=='minutes,revision,stories'||
    !Number.isSafeInteger(value.revision)||value.revision<1||
    !Number.isInteger(value.stories)||value.stories<1||value.stories>5||
    !Array.isArray(value.minutes)||value.minutes.length<1||value.minutes.length>4||
    new Set(value.minutes).size!==value.minutes.length||
    !value.minutes.every(m=>Number.isInteger(m)&&m>0&&m<=1440))return null;
  return {revision:value.revision,minutes:value.minutes,stories:value.stories};
}
export function presetFromNotes(body){
  const raw=typeof body==='string'&&body.match(/<!-- HELIX-PRESETS-1 (\{[^\r\n]{1,256}\}) -->/);
  try{return raw?preferences(JSON.parse(raw[1])):null;}catch{return null;}
}
export function quickDate(minutes,now=Date.now()){
  const d=new Date(Math.ceil((now+minutes*60000)/60000)*60000);
  const pad=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());
}

export function updateFiles(data,current){
  const {version}=parseRelease(data);
  parts(current);
  function asset(name){
    const f=data.assets.find(a=>a?.name===name&&a.state==='uploaded'&&
      a.browser_download_url===ROOT+'/download/v'+version+'/'+name);
    if(!f||!Number.isSafeInteger(f.size)||f.size<1||f.size>64*1024*1024||
        !/^sha256:[a-f0-9]{64}$/.test(f.digest))return null;
    return {size:f.size,hash:f.digest.slice(7)};
  }
  const apk=asset('HELIX-arm64.apk'),delta=asset('HELIX-from-'+current+'.delta');
  return {apk,delta:delta&&apk&&delta.size<apk.size?delta:null};
}
