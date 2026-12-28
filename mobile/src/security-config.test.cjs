const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const Module=require('node:module');
// Test the mod logic without Expo installed; real prebuild and APK checks still run in CI.
test('Android prebuild mod adds native transport and release security files',async()=>{
  const mods={};const original=Module._load;let plugin;
  try{Module._load=function(name,...args){if(name==='expo/config-plugins')return {withAndroidManifest:(c,f)=>(mods.manifest=f,c),withMainApplication:(c,f)=>(mods.application=f,c),withDangerousMod:(c,[_platform,f])=>(mods.files=f,c)};return original.call(this,name,...args);};plugin=require('../plugins/withHelixSecurity');}finally{Module._load=original;}
  plugin({});const root=fs.mkdtempSync(path.join(os.tmpdir(),'helix-mod-'));
  try{
    const m=mods.manifest({modResults:{manifest:{application:[{$:{}}]}}}).modResults.manifest.application[0].$;
    assert.equal(m['android:usesCleartextTraffic'],'false');assert.equal(m['android:allowBackup'],'false');assert.equal(m['android:networkSecurityConfig'],'@xml/helix_network_security');
    const template={modResults:{contents:'PackageList(this).packages.apply {\n}'}};mods.application(template);mods.application(template);assert.equal((template.modResults.contents.match(/HelixNetworkPackage\(\)/g)||[]).length,1);
    await mods.files({modRequest:{platformProjectRoot:root,projectRoot:path.resolve(__dirname,'..')}});const main=path.join(root,'app/src/main');const xml=fs.readFileSync(path.join(main,'res/xml/helix_network_security.xml'),'utf8');assert.match(xml,/cleartextTrafficPermitted="false"/);assert.match(xml,/certificates src="system"/);assert.ok(fs.existsSync(path.join(main,'java/com/alan/helix/security/HelixNetworkPackage.kt')));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
