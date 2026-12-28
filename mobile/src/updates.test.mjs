import test from 'node:test';
import assert from 'node:assert/strict';
import {compareVersions,parseRelease} from './updates.mjs';
const base='https://github.com/Alan04232/miniserver/releases';
const valid=()=>({draft:false,prerelease:false,tag_name:'v0.10.0',html_url:base+'/tag/v0.10.0',assets:[{name:'HELIX-arm64.apk',browser_download_url:base+'/download/v0.10.0/HELIX-arm64.apk',size:123,state:'uploaded'}]});
test('numeric version ordering',()=>{assert.equal(compareVersions('0.10.0','0.3.0'),1);assert.equal(compareVersions('0.3.0','0.3.0'),0);assert.equal(compareVersions('0.3.0','1.0.0'),-1);});
test('accepts stable official release',()=>assert.deepEqual(parseRelease(valid()),{version:'0.10.0',url:base+'/tag/v0.10.0'}));
test('rejects draft, prerelease, and malformed versions',()=>{for(const fields of [{draft:true},{prerelease:true},{tag_name:'v1.0.0-beta'},{tag_name:'v01.0.0'},{tag_name:'v9007199254740992.0.0'}])assert.throws(()=>parseRelease({...valid(),...fields}));});
test('rejects tampered links and missing APKs',()=>{for(const fields of [{html_url:'https://evil.example'},{assets:[]},{assets:[{...valid().assets[0],state:'new'}]},{assets:[{...valid().assets[0],browser_download_url:'https://github.com.evil.example/a.apk'}]},{assets:[{...valid().assets[0],browser_download_url:'https://github.com/Other/miniserver/releases/download/v0.10.0/HELIX-arm64.apk'}]}])assert.throws(()=>parseRelease({...valid(),...fields}));});
import {preferences,presetFromNotes,quickDate} from './updates.mjs';
test('only bounded numeric preferences are accepted',()=>{
 const p={revision:1,minutes:[10,25,60],stories:2};
 assert.deepEqual(presetFromNotes('<!-- HELIX-PRESETS-1 '+JSON.stringify(p)+' -->'),p);
 for(const x of [{url:'test'},{revision:-1},{minutes:[0]},{minutes:[1,1]},{minutes:['10']},{stories:50}])assert.equal(preferences({...p,...x}),null);
 assert.equal(presetFromNotes('<!-- HELIX-PRESETS-1 {x} -->'),null);
});
test('quick reminder rolls over midnight',()=>assert.equal(quickDate(10,new Date(2026,11,31,23,55).getTime()),'2027-01-01 00:05'));
import {updateFiles} from './updates.mjs';
test('prefer smaller checksum-backed patch for installed version only',()=>{
 const d=valid();d.assets[0].digest='sha256:'+'a'.repeat(64);
 const name='HELIX-from-0.4.1.delta';
 d.assets.push({...d.assets[0],name,size:40,browser_download_url:base+'/download/v0.10.0/'+name});
 assert.equal(updateFiles(d,'0.4.1').delta.size,40);
 assert.equal(updateFiles(d,'0.4.0').delta,null);
 d.assets[1].size=500;assert.equal(updateFiles(d,'0.4.1').delta,null);
 d.assets[0].digest='missing';assert.equal(updateFiles(d,'0.4.1').apk,null);
});
